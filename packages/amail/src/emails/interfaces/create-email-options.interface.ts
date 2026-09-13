import type { Response, Tag, Attachment } from '../../interfaces.js';

export interface CreateEmailOptions {
  /** 可选显示名，或 `"名字 <任意邮箱>"`。邮箱部分会被通道的发件地址覆盖。 */
  from?: string;
  /** Recipient email address. Max 50. */
  to: string | string[];
  /** Email subject. */
  subject: string;
  /** The HTML version of the message. */
  html?: string;
  /** The plain text version of the message. */
  text?: string;
  /** Carbon copy recipient email address. */
  cc?: string | string[];
  /** Blind carbon copy recipient email address. */
  bcc?: string | string[];
  /** Reply-to email address. */
  replyTo?: string | string[];
  /** Custom headers to add to the email. */
  headers?: Record<string, string>;
  /** Email tags. */
  tags?: Tag[];
  /** Filename and content of attachments. */
  attachments?: Attachment[];
  /** Schedule email to be sent later. ISO 8601 or `in 5 minutes`. */
  scheduledAt?: string;
  /** SMTP 通道 ID，默认 `auto`。 */
  providerId?: string;
  /** @deprecated Use `providerId` instead. */
  provider?: string;
}

export interface CreateEmailRequestOptions {
  headers?: HeadersInit;
  idempotencyKey?: string;
}

export interface CreateEmailResponseSuccess {
  id: string;
}

export type CreateEmailResponse = Response<CreateEmailResponseSuccess>;
