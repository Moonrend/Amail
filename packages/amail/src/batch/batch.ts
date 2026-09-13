import type { Amail } from '../amail.js';
import type {
  CreateBatchOptions,
  CreateBatchRequestOptions,
  CreateBatchResponse,
  CreateBatchSuccessResponse,
} from './interfaces/create-batch-options.interface.js';
import { parseEmailToApiOptions } from '../emails/parse-email.js';

export class Batch {
  constructor(private readonly amail: Amail) {}

  /**
   * Send batch emails (alias for `create`).
   */
  async send(
    payload: CreateBatchOptions,
    options: CreateBatchRequestOptions = {},
  ): Promise<CreateBatchResponse> {
    return this.create(payload, options);
  }

  /**
   * Send multiple emails in a single request. Attachments are not supported.
   */
  async create(
    payload: CreateBatchOptions,
    options: CreateBatchRequestOptions = {},
  ): Promise<CreateBatchResponse> {
    const emails = payload.map((email) =>
      parseEmailToApiOptions(email, this.amail.providerId, false),
    );

    const data = await this.amail.post<CreateBatchSuccessResponse>(
      '/emails/batch',
      emails,
      {
        headers: {
          'x-batch-validation': options.batchValidation ?? 'strict',
          ...options.headers,
        },
        idempotencyKey: options.idempotencyKey,
      },
    );

    return data;
  }
}
