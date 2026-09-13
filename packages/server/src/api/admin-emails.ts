import type { FastifyInstance } from 'fastify'
import { eq } from 'drizzle-orm'
import { authenticateAdmin } from '../auth/middleware.js'
import {
  processSendEmail,
  processBatchEmails,
  updateScheduledEmail,
  type SendEmailInput,
} from '../services/email-sender.js'
import { getDb } from '../db/index.js'
import { emailLogs, apiKeys, smtpConfigs } from '../db/schema.js'
import { lastEventFromStatus, parsePayload } from '../services/email-status.js'
import {
  assertParsed,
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

export async function adminEmailRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/send', async (request, reply) => {
    if (!(await authenticateAdmin(request, reply))) return
    const data = assertParsed(parseSendEmailBody(request.body))
    const result = await processSendEmail(data as SendEmailInput, null)
    return reply.send(result)
  })

  app.post('/api/send/batch', async (request, reply) => {
    if (!(await authenticateAdmin(request, reply))) return
    const parsed = parseBatchEmailBodyPermissive(request.body)
    const sendable: SendEmailInput[] = []
    const indexMap: number[] = []
    parsed.emails.forEach((email, index) => {
      if (!email) return
      sendable.push(email as SendEmailInput)
      indexMap.push(index)
    })
    const result = await processBatchEmails(sendable, null, { validation: 'permissive' })
    const errors = [
      ...parsed.errors,
      ...(result.errors || []).map((err) => ({
        index: indexMap[err.index] ?? err.index,
        message: err.message,
      })),
    ].sort((a, b) => a.index - b.index)
    return reply.send({ data: result.data, errors })
  })

  app.get<{ Params: { id: string } }>('/api/emails/:id', async (request, reply) => {
    if (!(await authenticateAdmin(request, reply))) return

    const db = getDb()
    const row = db.select({
      id: emailLogs.id,
      api_key_id: emailLogs.apiKeyId,
      smtp_config_id: emailLogs.smtpConfigId,
      from_address: emailLogs.fromAddress,
      to_addresses: emailLogs.toAddresses,
      subject: emailLogs.subject,
      status: emailLogs.status,
      error_message: emailLogs.errorMessage,
      message_id: emailLogs.messageId,
      scheduled_at: emailLogs.scheduledAt,
      created_at: emailLogs.createdAt,
      sent_at: emailLogs.sentAt,
      payload: emailLogs.payload,
      key_name: apiKeys.name,
      provider_name: smtpConfigs.name,
    })
      .from(emailLogs)
      .leftJoin(apiKeys, eq(apiKeys.id, emailLogs.apiKeyId))
      .leftJoin(smtpConfigs, eq(smtpConfigs.id, emailLogs.smtpConfigId))
      .where(eq(emailLogs.id, request.params.id))
      .get()

    if (!row) return reply.code(404).send({ error: 'Not found' })

    const { payload: rawPayload, ...rest } = row
    const payload = parsePayload(rawPayload)
    return reply.send({
      ...rest,
      to_addresses: parseJsonArray(row.to_addresses),
      html: payload.html ?? null,
      text: payload.text ?? null,
      cc: payload.cc ?? [],
      bcc: payload.bcc ?? [],
      reply_to: payload.reply_to ?? [],
      tags: payload.tags ?? null,
      last_event: lastEventFromStatus(row.status),
    })
  })

  app.post<{ Params: { id: string } }>('/api/emails/:id/cancel', async (request, reply) => {
    if (!(await authenticateAdmin(request, reply))) return
    const db = getDb()
    const email = db.select({ id: emailLogs.id, status: emailLogs.status })
      .from(emailLogs)
      .where(eq(emailLogs.id, request.params.id))
      .get()
    if (!email) return reply.code(404).send({ error: 'Not found' })
    if (email.status !== 'queued' && email.status !== 'scheduled') {
      throw validationError('只能取消排队中或定时的邮件')
    }
    db.update(emailLogs).set({ status: 'cancelled' }).where(eq(emailLogs.id, request.params.id)).run()
    return reply.send({ object: 'email', id: request.params.id, deleted: true })
  })

  app.patch<{ Params: { id: string }; Body: { scheduled_at?: string } }>('/api/emails/:id', async (request, reply) => {
    if (!(await authenticateAdmin(request, reply))) return
    const scheduledAt = request.body?.scheduled_at
    if (!scheduledAt) throw validationError('scheduled_at is required')
    const result = await updateScheduledEmail(request.params.id, scheduledAt)
    return reply.send(result)
  })
}
