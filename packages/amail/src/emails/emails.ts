import type { Amail } from '../amail.js';
import type {
  CreateEmailOptions,
  CreateEmailRequestOptions,
  CreateEmailResponse,
  CreateEmailResponseSuccess,
} from './interfaces/create-email-options.interface.js';
import type {
  GetEmailResponse,
  GetEmailResponseSuccess,
} from './interfaces/get-email-options.interface.js';
import type {
  ListEmailsOptions,
  ListEmailsResponse,
  ListEmailsResponseSuccess,
} from './interfaces/list-emails-options.interface.js';
import type {
  CancelEmailResponse,
  CancelEmailResponseSuccess,
  UpdateEmailOptions,
  UpdateEmailResponse,
  UpdateEmailResponseSuccess,
} from './interfaces/cancel-email-options.interface.js';
import type {
  ListProvidersResponse,
  ListProvidersResponseSuccess,
} from './interfaces/list-providers.interface.js';
import { parseEmailToApiOptions } from './parse-email.js';

function buildPaginationQuery(options: ListEmailsOptions): string {
  const params = new URLSearchParams();
  if (options.limit !== undefined) params.set('limit', options.limit.toString());
  if (options.after !== undefined) params.set('after', options.after);
  if (options.before !== undefined) params.set('before', options.before);
  return params.toString();
}

export class Emails {
  constructor(private readonly amail: Amail) {}

  /**
   * Send an email (alias for `create`).
   */
  async send(
    payload: CreateEmailOptions,
    options: CreateEmailRequestOptions = {},
  ): Promise<CreateEmailResponse> {
    return this.create(payload, options);
  }

  /**
   * Send a single email.
   */
  async create(
    payload: CreateEmailOptions,
    options: CreateEmailRequestOptions = {},
  ): Promise<CreateEmailResponse> {
    const data = await this.amail.post<CreateEmailResponseSuccess>(
      '/emails',
      parseEmailToApiOptions(payload, this.amail.providerId),
      options,
    );
    return data;
  }

  /**
   * Get an email by ID.
   */
  async get(id: string): Promise<GetEmailResponse> {
    const data = await this.amail.get<GetEmailResponseSuccess>(
      `/emails/${id}`,
    );
    return data;
  }

  /**
   * List emails with cursor-based pagination.
   */
  async list(options: ListEmailsOptions = {}): Promise<ListEmailsResponse> {
    const queryString = buildPaginationQuery(options);
    const url = queryString ? `/emails?${queryString}` : '/emails';
    const data = await this.amail.get<ListEmailsResponseSuccess>(url);
    return data;
  }

  /**
   * Cancel a queued or scheduled email.
   */
  async cancel(id: string): Promise<CancelEmailResponse> {
    const data = await this.amail.post<CancelEmailResponseSuccess>(
      `/emails/${id}/cancel`,
    );
    return data;
  }

  /**
   * Cancel via DELETE /emails/:id. Same as `cancel`.
   */
  async remove(id: string): Promise<CancelEmailResponse> {
    const data = await this.amail.delete<CancelEmailResponseSuccess>(
      `/emails/${id}`,
    );
    return data;
  }

  /**
   * Update a scheduled email's send time.
   */
  async update(
    id: string,
    payload: UpdateEmailOptions,
  ): Promise<UpdateEmailResponse> {
    const data = await this.amail.patch<UpdateEmailResponseSuccess>(
      `/emails/${id}`,
      { scheduled_at: payload.scheduledAt },
    );
    return data;
  }

  /**
   * List available SMTP providers.
   */
  async providers(): Promise<ListProvidersResponse> {
    const data = await this.amail.get<ListProvidersResponseSuccess>(
      '/emails/providers',
    );
    return data;
  }
}
