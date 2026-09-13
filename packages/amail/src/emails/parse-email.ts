import type { CreateEmailOptions } from './interfaces/create-email-options.interface.js';

export function parseEmailToApiOptions(
  email: CreateEmailOptions,
  defaultProviderId?: string,
  allowAttachments = true,
) {
  const providerId = email.providerId ?? email.provider ?? defaultProviderId ?? 'auto';
  return {
    from: email.from,
    to: email.to,
    subject: email.subject,
    html: email.html,
    text: email.text,
    cc: email.cc,
    bcc: email.bcc,
    reply_to: email.replyTo,
    headers: email.headers,
    tags: email.tags,
    attachments: allowAttachments
      ? email.attachments?.map((a) => ({
          content: a.content,
          filename: a.filename,
          path: a.path,
          content_type: a.contentType,
          content_id: a.contentId,
        }))
      : undefined,
    scheduled_at: email.scheduledAt,
    provider_id: providerId,
  };
}
