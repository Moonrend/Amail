import { z } from 'zod'
import { validationError } from '../errors.js'

// Strict: unknown keys such as `path`, `href` or `raw` are rejected so callers can only
// supply inline content, never a file or URL source for Nodemailer to resolve.
const attachmentSchema = z.object({
  content: z.union([z.string(), z.instanceof(Buffer)]),
  filename: z.string().optional(),
  content_type: z.string().optional(),
  content_id: z.string().optional(),
}).strict()

const sendEmailSchema = z.object({
  from: z.string().optional(),
  to: z.union([z.string(), z.array(z.string()).max(50)]),
  subject: z.string().min(1),
  html: z.string().optional(),
  text: z.string().optional(),
  cc: z.union([z.string(), z.array(z.string())]).optional(),
  bcc: z.union([z.string(), z.array(z.string())]).optional(),
  reply_to: z.union([z.string(), z.array(z.string())]).optional(),
  headers: z.record(z.string(), z.string()).optional(),
  tags: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
  attachments: z.array(attachmentSchema).optional(),
  scheduled_at: z.string().optional(),
  provider: z.string().min(1).optional(),
  provider_id: z.string().min(1).optional(),
}).refine((value) => Boolean(value.html || value.text), {
  message: 'Either html or text is required',
  path: ['html'],
}).transform(({ provider_id, ...value }) => ({
  ...value,
  provider: value.provider ?? provider_id ?? 'auto',
}))

export const batchEmailSchema = z.array(sendEmailSchema).max(100)

export type ParsedSendEmailBody = z.infer<typeof sendEmailSchema>

export function parseSendEmailBody(body: unknown) {
  return sendEmailSchema.safeParse(body)
}

export function parseBatchEmailBody(body: unknown) {
  return batchEmailSchema.safeParse(body)
}

export function parseBatchEmailBodyPermissive(body: unknown): {
  emails: Array<ParsedSendEmailBody | null>
  errors: Array<{ index: number; message: string }>
} {
  if (!Array.isArray(body)) {
    throw validationError('Batch body must be an array')
  }
  if (body.length > 100) {
    throw validationError('Batch may contain at most 100 emails')
  }
  const emails: Array<ParsedSendEmailBody | null> = []
  const errors: Array<{ index: number; message: string }> = []
  body.forEach((item, index) => {
    const parsed = sendEmailSchema.safeParse(item)
    if (parsed.success) {
      emails.push(parsed.data)
    } else {
      emails.push(null)
      errors.push({
        index,
        message: parsed.error.issues.map((issue) => issue.message).join(', '),
      })
    }
  })
  return { emails, errors }
}

export function assertParsed<T>(result: z.ZodSafeParseResult<T>): T {
  if (result.success) return result.data
  throw validationError(result.error.issues.map((issue) => issue.message).join(', '), result.error)
}
