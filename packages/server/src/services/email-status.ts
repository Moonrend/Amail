export function lastEventFromStatus(status: string): string {
  if (status === 'cancelled') return 'canceled'
  if (status === 'sending') return 'sent'
  return status
}

export interface StoredEmailPayload {
  html?: string | null
  text?: string | null
  cc?: string[]
  bcc?: string[]
  reply_to?: string[]
  headers?: Record<string, string> | null
  tags?: Array<{ name: string; value: string }> | null
  attachments?: Array<{
    content?: string | Buffer
    filename?: string
    path?: string
    content_type?: string
    content_id?: string
  }> | null
}

export function parsePayload(raw: string | null | undefined): StoredEmailPayload {
  if (!raw) return {}
  try {
    return JSON.parse(raw) as StoredEmailPayload
  } catch {
    return {}
  }
}
