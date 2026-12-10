import type { Response } from '../../interfaces.js';

export interface Provider {
  id: string;
  name: string | null;
  from_address: string | null;
  from_name: string | null;
}

export interface ListProvidersResponseSuccess {
  data: Provider[];
}

export type ListProvidersResponse = Response<ListProvidersResponseSuccess>;
