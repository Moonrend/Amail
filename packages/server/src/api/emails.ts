import type { FastifyInstance } from 'fastify'
import { eq, and, gt, lt, desc, asc } from 'drizzle-orm'
import { authenticateApi } from '../auth/middleware.js'
import {
  processSendEmail,
  processBatchEmails,
  updateScheduledEmail,
  type SendEmailInput,
} from '../services/email-sender.js'
import { listSmtpConfigs } from '../smtp/manager.js'
import { getDb } from '../db/index.js'
import { emailLogs } from '../db/schema.js'
import { lastEventFromStatus, parsePayload } from '../services/email-status.js'
import {
  assertParsed,
  parseBatchEmailBody,
  parseBatchEmailBodyPermissive,
  parseSendEmailBody,
} from './email-schema.js'
import { validationError } from '../errors.js'

function parseJsonArray(raw: string): string[] {
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value : [String(value)]
  } catch {
    return raw ? [raw] : []
  }
}

function serializeEmail(row: {
  id: string
  from: string
  to: string
  subject: string
  status: string
  last_error?: string | null
  message_id: string | null
  scheduled_at: string | null
  created_at: string
  sent_at: string | null
  payload?: string | null
}, detail = false) {
  const payload = parsePayload(row.payload)
  const base = {
    object: 'email' as const,
    id: row.id,
    from: row.from,
    to: parseJsonArray(row.to),
    subject: row.subject,
    cc: payload.cc ?? [],
    bcc: payload.bcc ?? [],
    reply_to: payload.reply_to ?? [],
    last_event: lastEventFromStatus(row.status),
    scheduled_at: row.scheduled_at,
    created_at: row.created_at,
    status: row.status,
    message_id: row.message_id,
    sent_at: row.sent_at,
  }
  if (!detail) return base
  return {
    ...base,
    html: payload.html ?? null,
    text: payload.text ?? null,
    tags: payload.tags ?? null,
    headers: payload.headers ?? null,
    last_error: row.last_error ?? null,
  }
}

function batchValidationMode(header: unknown): 'strict' | 'permissive' {
  return String(header || 'strict').toLowerCase() === 'permissive' ? 'permissive' : 'strict'
}

async function cancelEmail(id: string, apiKeyId: string) {
  const db = getDb()
  const email = db.select({ id: emailLogs.id, status: emailLogs.status })
    .from(emailLogs)
    .where(and(eq(emailLogs.id, id), eq(emailLogs.apiKeyId, apiKeyId)))
    .get()

  if (!email) return { ok: false as const, code: 404, body: { statusCode: 404, name: 'not_found', message: 'Email not found' } }

  if (email.status !== 'queued' && email.status !== 'scheduled') {
    return {
      ok: false as const,
      code: 422,
      body: {
        statusCode: 422,
        name: 'validation_error',
        message: 'Can only cancel queued or scheduled emails',
      },
    }
  }

  db.update(emailLogs)
    .set({ status: 'cancelled' })
    .where(and(eq(emailLogs.id, id), eq(emailLogs.apiKeyId, apiKeyId)))
    .run()
  return { ok: true as const, body: { object: 'email', id, deleted: true } }
}

export async function emailRoutes(app: FastifyInstance): Promise<void> {
  app.post('/emails', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    const data = assertParsed(parseSendEmailBody(request.body))
    const idempotencyKey = request.headers['idempotency-key'] as string | undefined
    const result = await processSendEmail(data as SendEmailInput, apiKey.id, idempotencyKey)
    return reply.code(200).send({ id: result.id })
  })

  app.post('/emails/batch', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    const validation = batchValidationMode(request.headers['x-batch-validation'])
    const idempotencyKey = request.headers['idempotency-key'] as string | undefined

    if (validation === 'strict') {
      const emails = assertParsed(parseBatchEmailBody(request.body))
      const result = await processBatchEmails(emails as SendEmailInput[], apiKey.id, { validation, idempotencyKey })
      return reply.code(200).send({ data: result.data })
    }

    const parsed = parseBatchEmailBodyPermissive(request.body)
    const sendable: SendEmailInput[] = []
    const indexMap: number[] = []
    parsed.emails.forEach((email, index) => {
      if (!email) return
      sendable.push(email as SendEmailInput)
      indexMap.push(index)
    })

    const result = await processBatchEmails(sendable, apiKey.id, { validation: 'permissive', idempotencyKey })
    const errors = [
      ...parsed.errors,
      ...(result.errors || []).map((err) => ({
        index: indexMap[err.index] ?? err.index,
        message: err.message,
      })),
    ].sort((a, b) => a.index - b.index)

    return reply.code(200).send({ data: result.data, errors })
  })

  app.get('/emails/providers', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    try {
      const configs = await listSmtpConfigs()
      // Never expose SMTP hostnames to tenants: it leaks infrastructure and is
      // not needed to select a provider. Use the admin API for full details.
      return reply.header('Cache-Control', 'no-store').send({
        data: configs.map((c) => ({
          id: c.id,
          name: c.name,
          from_address: c.from_address,
          from_name: c.from_name,
        })),
      })
    } catch (err: any) {
      request.log.error(err, 'Failed to list providers')
      return reply.code(500).send({
        statusCode: 500,
        name: 'application_error',
        message: 'Internal server error',
      })
    }
  })

  app.get<{
    Querystring: { limit?: string; after?: string; before?: string }
  }>('/emails', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    const limit = Math.min(100, Math.max(1, parseInt(request.query.limit || '20', 10)))
    const after = request.query.after
    const before = request.query.before
    const db = getDb()

    const selectFields = {
      id: emailLogs.id,
      from: emailLogs.fromAddress,
      to: emailLogs.toAddresses,
      subject: emailLogs.subject,
      status: emailLogs.status,
      message_id: emailLogs.messageId,
      scheduled_at: emailLogs.scheduledAt,
      created_at: emailLogs.createdAt,
      sent_at: emailLogs.sentAt,
      payload: emailLogs.payload,
    }

    let rows: Array<typeof selectFields & Record<string, unknown>>

    if (after) {
      const cursor = db.select({ created_at: emailLogs.createdAt })
        .from(emailLogs)
        .where(and(eq(emailLogs.id, after), eq(emailLogs.apiKeyId, apiKey.id)))
        .get()
      if (!cursor) return reply.send({ object: 'list', data: [], has_more: false })

      rows = db.select(selectFields)
        .from(emailLogs)
        .where(and(eq(emailLogs.apiKeyId, apiKey.id), gt(emailLogs.createdAt, cursor.created_at)))
        .orderBy(asc(emailLogs.createdAt))
        .limit(limit + 1)
        .all() as any
    } else if (before) {
      const cursor = db.select({ created_at: emailLogs.createdAt })
        .from(emailLogs)
        .where(and(eq(emailLogs.id, before), eq(emailLogs.apiKeyId, apiKey.id)))
        .get()
      if (!cursor) return reply.send({ object: 'list', data: [], has_more: false })

      rows = db.select(selectFields)
        .from(emailLogs)
        .where(and(eq(emailLogs.apiKeyId, apiKey.id), lt(emailLogs.createdAt, cursor.created_at)))
        .orderBy(desc(emailLogs.createdAt))
        .limit(limit + 1)
        .all() as any
    } else {
      rows = db.select(selectFields)
        .from(emailLogs)
        .where(eq(emailLogs.apiKeyId, apiKey.id))
        .orderBy(desc(emailLogs.createdAt))
        .limit(limit + 1)
        .all() as any
    }

    const hasMore = rows.length > limit
    const data = rows.slice(0, limit).map((r: any) => serializeEmail(r))
    if (before) data.reverse()

    return reply.send({ object: 'list', has_more: hasMore, data })
  })

  app.get<{ Params: { id: string } }>('/emails/:id', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    const db = getDb()
    const email = db.select({
      id: emailLogs.id,
      from: emailLogs.fromAddress,
      to: emailLogs.toAddresses,
      subject: emailLogs.subject,
      status: emailLogs.status,
      last_error: emailLogs.errorMessage,
      message_id: emailLogs.messageId,
      scheduled_at: emailLogs.scheduledAt,
      created_at: emailLogs.createdAt,
      sent_at: emailLogs.sentAt,
      payload: emailLogs.payload,
    })
      .from(emailLogs)
      .where(and(eq(emailLogs.id, request.params.id), eq(emailLogs.apiKeyId, apiKey.id)))
      .get()

    if (!email) {
      return reply.code(404).send({
        statusCode: 404,
        name: 'not_found',
        message: 'Email not found',
      })
    }

    return reply.send(serializeEmail(email, true))
  })

  app.patch<{ Params: { id: string }; Body: { scheduled_at?: string } }>('/emails/:id', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    const scheduledAt = request.body?.scheduled_at
    if (!scheduledAt) throw validationError('scheduled_at is required')
    const result = await updateScheduledEmail(request.params.id, scheduledAt, apiKey.id)
    return reply.send(result)
  })

  app.post<{ Params: { id: string } }>('/emails/:id/cancel', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    const result = await cancelEmail(request.params.id, apiKey.id)
    if (!result.ok) return reply.code(result.code).send(result.body)
    return reply.send(result.body)
  })

  app.delete<{ Params: { id: string } }>('/emails/:id', async (request, reply) => {
    const apiKey = await authenticateApi(request, reply)
    if (!apiKey) return

    const result = await cancelEmail(request.params.id, apiKey.id)
    if (!result.ok) return reply.code(result.code).send(result.body)
    return reply.send(result.body)
  })
}
