import { validationError } from '../errors.js'

export interface EmailAttachmentInput {
  content: string | Buffer
  filename?: string
  content_type?: string
  content_id?: string
}

// Forced on every Nodemailer transport and message so attachment sources can never be
// read from the server's filesystem or fetched from the network.
export const SAFE_CONTENT_ACCESS = {
  disableFileAccess: true,
  disableUrlAccess: true,
} as const

export function toNodemailerAttachments(attachments: ReadonlyArray<Partial<EmailAttachmentInput>>) {
  return attachments.map((attachment, index) => {
    const { content } = attachment
    if (typeof content !== 'string' && !Buffer.isBuffer(content)) {
      throw validationError(`attachments[${index}].content is required`)
    }
    return {
      content,
      filename: attachment.filename,
      contentType: attachment.content_type,
      cid: attachment.content_id,
    }
  })
}
