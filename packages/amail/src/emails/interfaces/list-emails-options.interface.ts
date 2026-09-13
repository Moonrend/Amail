import type { Response } from '../../interfaces.js';

export interface ListEmailsOptions {
  limit?: number;
  after?: string;
  before?: string;
}

export interface ListEmailsResponseSuccess {
  object?: 'list';
  has_more: boolean;
  data: Array<{
    object?: 'email';
    id: string;
    from: string;
    to: string[];
    subject: string;
    cc: string[];
    bcc: string[];
    reply_to: string[];
    last_event: string;
    status: string;
    scheduled_at: string | null;
    created_at: string;
    sent_at: string | null;
    message_id: string | null;
  }>;
}

export type ListEmailsResponse = Response<ListEmailsResponseSuccess>;
