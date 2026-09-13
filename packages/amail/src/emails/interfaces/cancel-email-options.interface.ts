import type { Response } from '../../interfaces.js';

export interface CancelEmailResponseSuccess {
  object: string;
  id: string;
  deleted: boolean;
}

export type CancelEmailResponse = Response<CancelEmailResponseSuccess>;

export interface UpdateEmailOptions {
  scheduledAt: string;
}

export interface UpdateEmailResponseSuccess {
  object: string;
  id: string;
}

export type UpdateEmailResponse = Response<UpdateEmailResponseSuccess>;
