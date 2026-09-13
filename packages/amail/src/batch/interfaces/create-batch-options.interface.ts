import type { Response } from '../../interfaces.js';
import type { CreateEmailOptions } from '../../emails/interfaces/create-email-options.interface.js';

export type CreateBatchOptions = CreateEmailOptions[];

export interface CreateBatchRequestOptions {
  headers?: HeadersInit;
  batchValidation?: 'strict' | 'permissive';
  idempotencyKey?: string;
}

export interface CreateBatchSuccessResponse {
  data: Array<{ id: string }>;
  errors?: Array<{ index: number; message: string }>;
}

export type CreateBatchResponse = Response<CreateBatchSuccessResponse>;
