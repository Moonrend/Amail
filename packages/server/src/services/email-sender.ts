import { nanoid } from 'nanoid'
import { eq, sql, and, isNull } from 'drizzle-orm'
import { getDb } from '../db/index.js'
import { emailLogs, analyticsDaily, type EmailLog } from '../db/schema.js'
import { now } from '../db/timestamp.js'
import { selectSmtpConfig, getSmtpConfigById, sendEmail } from '../smtp/manager.js'
import { normalizeAddressList, resolveFrom } from './from-address.js'
import { parseScheduledAt, isFuture } from './scheduled-at.js'
import { parsePayload, type StoredEmailPayload } from './email-status.js'
import { isAppError, notFound, validationError } from '../errors.js'
import { SAFE_CONTENT_ACCESS, toNodemailerAttachments, type EmailAttachmentInput } from './attachments.js'

export interface SendEmailInput {
  from?: string
  to: string | string[]
  subject: string
  html?: string
  text?: string
  cc?: string | string[]
  bcc?: string | string[]
  reply_to?: string | string[]
  headers?: Record<string, string>
  tags?: Array<{ name: string; value: string }>
  attachments?: EmailAttachmentInput[]
  scheduled_at?: string
  provider: string
}

export interface SendEmailResult {
  id: string
  status: string
}

/** Scope a lookup to the owning API key. Admin-created emails have no owner. */
function ownerCondition(apiKeyId: string | null) {
  return apiKeyId ? eq(emailLogs.apiKeyId, apiKeyId) : isNull(emailLogs.apiKeyId)
}

function recordAnalytics(db: ReturnType<typeof getDb>, apiKeyId: string | null, delivered: boolean): void {
  if (!apiKeyId) return
  const today = new Date().toISOString().slice(0, 10)
  db.insert(analyticsDaily).values({
    id: nanoid(),
    date: today,
    apiKeyId,
    totalSent: 1,
    totalDelivered: delivered ? 1 : 0,
    totalFailed: delivered ? 0 : 1,
    createdAt: now(),
  }).onConflictDoUpdate({
    target: [analyticsDaily.date, analyticsDaily.apiKeyId],
    set: {
      totalSent: sql`${analyticsDaily.totalSent} + 1`,
      totalDelivered: delivered
        ? sql`${analyticsDaily.totalDelivered} + 1`
        : sql`${analyticsDaily.totalDelivered}`,
      totalFailed: delivered
        ? sql`${analyticsDaily.totalFailed}`
        : sql`${analyticsDaily.totalFailed} + 1`,
    },
  }).run()
}

function mailOptionsFromLog(row: EmailLog, payload: StoredEmailPayload) {
  let toAddresses: string[] = []
  try { toAddresses = JSON.parse(row.toAddresses) } catch { toAddresses = [row.toAddresses] }

  const mailOptions: Record<string, unknown> = {
    from: row.fromAddress,
    to: toAddresses.join(', '),
    subject: row.subject,
    html: payload.html || undefined,
    text: payload.text || undefined,
    ...SAFE_CONTENT_ACCESS,
  }

  if (payload.cc?.length) mailOptions.cc = payload.cc.join(', ')
  if (payload.bcc?.length) mailOptions.bcc = payload.bcc.join(', ')
  if (payload.reply_to?.length) mailOptions.replyTo = payload.reply_to.join(', ')
  if (payload.headers) mailOptions.headers = payload.headers
  if (payload.attachments?.length) {
    mailOptions.attachments = toNodemailerAttachments(payload.attachments)
  }
  return mailOptions
}

export async function deliverQueuedEmail(row: EmailLog): Promise<void> {
  const db = getDb()
  if (!row.smtpConfigId) throw validationError('邮件没有关联发件通道')

  db.update(emailLogs).set({ status: 'sending' }).where(eq(emailLogs.id, row.id)).run()

  try {
    const mailOptions = mailOptionsFromLog(row, parsePayload(row.payload))
    const result = await sendEmail(row.smtpConfigId, mailOptions)
    db.transaction(() => {
      db.update(emailLogs).set({
        status: 'delivered',
        messageId: result.messageId,
        sentAt: now(),
      }).where(eq(emailLogs.id, row.id)).run()
      recordAnalytics(db, row.apiKeyId, true)
    })
  } catch (err: any) {
    db.transaction(() => {
      db.update(emailLogs).set({
        status: 'failed',
        errorMessage: err.message,
        sentAt: now(),
      }).where(eq(emailLogs.id, row.id)).run()
      recordAnalytics(db, row.apiKeyId, false)
    })
    throw err
  }
}

export async function processSendEmail(
  input: SendEmailInput,
  apiKeyId: string | null,
  idempotencyKey?: string,
): Promise<SendEmailResult> {
  const db = getDb()

  if (idempotencyKey) {
    const existing = db.select({ id: emailLogs.id, status: emailLogs.status })
      .from(emailLogs)
      .where(and(eq(emailLogs.idempotencyKey, idempotencyKey), ownerCondition(apiKeyId)))
      .get()
    if (existing) return existing
  }

  const toAddresses = normalizeAddressList(input.to)
  const replyTo = normalizeAddressList(input.reply_to)
  const ccList = normalizeAddressList(input.cc)
  const bccList = normalizeAddressList(input.bcc)

  const smtpConfig = input.provider === 'auto'
    ? await selectSmtpConfig()
    : await getSmtpConfigById(input.provider)

  const fromAddress = resolveFrom(input.from, smtpConfig)

  let scheduledAt: string | null = null
  let status: 'queued' | 'scheduled' = 'queued'
  if (input.scheduled_at) {
    let when: Date
    try {
      when = parseScheduledAt(input.scheduled_at)
    } catch (err: any) {
      throw validationError(err.message || 'Invalid scheduled_at')
    }
    if (isFuture(when)) {
      scheduledAt = when.toISOString()
      status = 'scheduled'
    }
  }

  const payload: StoredEmailPayload = {
    html: input.html ?? null,
    text: input.text ?? null,
    cc: ccList,
    bcc: bccList,
    reply_to: replyTo,
    headers: input.headers ?? null,
    tags: input.tags ?? null,
    attachments: input.attachments ?? null,
  }

  const emailId = nanoid(21)
  const ts = now()
  db.insert(emailLogs).values({
    id: emailId,
    apiKeyId,
    smtpConfigId: smtpConfig.id,
    fromAddress,
    toAddresses: JSON.stringify(toAddresses),
    subject: input.subject,
    hasHtml: input.html ? 1 : 0,
    hasText: input.text ? 1 : 0,
    hasAttachments: input.attachments?.length ? 1 : 0,
    attachmentCount: input.attachments?.length || 0,
    status,
    idempotencyKey: idempotencyKey || null,
    scheduledAt,
    queuedAt: ts,
    createdAt: ts,
    payload: JSON.stringify(payload),
  }).run()

  if (status === 'scheduled') return { id: emailId, status }

  const row = db.select().from(emailLogs).where(eq(emailLogs.id, emailId)).get()!
  try {
    await deliverQueuedEmail(row)
    return { id: emailId, status: 'delivered' }
  } catch {
    return { id: emailId, status: 'failed' }
  }
}

export async function processBatchEmails(
  emails: SendEmailInput[],
  apiKeyId: string | null,
  opts: { validation: 'strict' | 'permissive'; idempotencyKey?: string },
): Promise<{ data: Array<{ id: string }>; errors?: Array<{ index: number; message: string }> }> {
  if (opts.validation === 'strict' && emails.some((e) => e.attachments?.length)) {
    throw validationError('attachments are not supported in batch')
  }

  if (opts.idempotencyKey) {
    const db = getDb()
    const prefix = `${opts.idempotencyKey}#`
    // Escape LIKE wildcards so a key containing % or _ cannot match other keys.
    const likePrefix = `${prefix.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`
    const existing = db.select({ id: emailLogs.id, idempotencyKey: emailLogs.idempotencyKey })
      .from(emailLogs)
      .where(and(
        ownerCondition(apiKeyId),
        sql`${emailLogs.idempotencyKey} LIKE ${likePrefix} ESCAPE '\\'`,
      ))
      .all()
      .filter((r) => r.idempotencyKey?.startsWith(prefix))
      .sort((a, b) => Number(a.idempotencyKey!.split('#').pop()) - Number(b.idempotencyKey!.split('#').pop()))
    if (existing.length) return { data: existing.map((r) => ({ id: r.id })) }
  }

  const prepared: Array<{ index: number; input: SendEmailInput } | { index: number; error: string }> = []
  for (let i = 0; i < emails.length; i++) {
    const email = emails[i]
    if (email.attachments?.length) {
      prepared.push({ index: i, error: 'attachments are not supported in batch' })
      continue
    }
    try {
      const smtpConfig = email.provider === 'auto'
        ? await selectSmtpConfig()
        : await getSmtpConfigById(email.provider)
      resolveFrom(email.from, smtpConfig)
      if (email.scheduled_at) parseScheduledAt(email.scheduled_at)
      prepared.push({ index: i, input: email })
    } catch (err: any) {
      prepared.push({ index: i, error: isAppError(err) ? err.message : (err.message || 'Invalid email') })
    }
  }

  const errors = prepared.filter((p): p is { index: number; error: string } => 'error' in p)
  if (opts.validation === 'strict' && errors.length) {
    throw validationError(errors.map((e) => `#${e.index}: ${e.error}`).join('; '))
  }

  const data: Array<{ id: string }> = []
  const sendErrors = [...errors]
  for (const item of prepared) {
    if ('error' in item) continue
    const result = await processSendEmail(
      item.input,
      apiKeyId,
      opts.idempotencyKey ? `${opts.idempotencyKey}#${item.index}` : undefined,
    )
    data.push({ id: result.id })
  }

  if (opts.validation === 'permissive') {
    return { data, errors: sendErrors.map((e) => ({ index: e.index, message: e.error })) }
  }
  return { data }
}

export async function updateScheduledEmail(
  id: string,
  scheduledAtRaw: string,
  apiKeyId: string | null = null,
): Promise<{ object: string; id: string }> {
  const db = getDb()
  // null = admin scope (all emails); a key can only touch its own emails.
  const rowWhere = apiKeyId
    ? and(eq(emailLogs.id, id), eq(emailLogs.apiKeyId, apiKeyId))
    : eq(emailLogs.id, id)
  const row = db.select().from(emailLogs).where(rowWhere).get()
  if (!row) throw notFound('Email not found')
  if (row.status !== 'scheduled') throw validationError('Can only update scheduled emails')

  let when: Date
  try {
    when = parseScheduledAt(scheduledAtRaw)
  } catch (err: any) {
    throw validationError(err.message || 'Invalid scheduled_at')
  }

  if (!isFuture(when)) {
    db.update(emailLogs).set({ scheduledAt: when.toISOString(), status: 'queued' }).where(rowWhere).run()
    const fresh = db.select().from(emailLogs).where(rowWhere).get()!
    await deliverQueuedEmail(fresh)
    return { object: 'email', id }
  }

  db.update(emailLogs).set({ scheduledAt: when.toISOString() }).where(rowWhere).run()
  return { object: 'email', id }
}

export async function processDueScheduledEmails(): Promise<number> {
  const db = getDb()
  const rows = db.select().from(emailLogs).where(eq(emailLogs.status, 'scheduled')).all()
  const due = rows.filter((r) => r.scheduledAt && !Number.isNaN(new Date(r.scheduledAt).getTime()) && new Date(r.scheduledAt).getTime() <= Date.now())

  let sent = 0
  for (const row of due) {
    const claimed = db.update(emailLogs)
      .set({ status: 'sending' })
      .where(and(eq(emailLogs.id, row.id), eq(emailLogs.status, 'scheduled')))
      .run()
    if (!claimed.changes) continue
    const fresh = db.select().from(emailLogs).where(eq(emailLogs.id, row.id)).get()
    if (!fresh) continue
    try {
      await deliverQueuedEmail(fresh)
      sent++
    } catch {
      // 已记失败
    }
  }
  return sent
}
