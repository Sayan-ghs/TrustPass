import { http, USE_MOCK } from '../lib/api';
import { api as mockApi } from '../lib/legacyApi';
import { unwrapMock } from './serviceUtils';

export type CreatePassPayload = Parameters<typeof mockApi.createPass>[0];

export const passService = {
  async create(payload: CreatePassPayload): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.createPass(payload));
    const { data } = await http.post<unknown>('passes', payload);
    return data;
  },

  async listMine(): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.getMyPasses());
    const { data } = await http.get<unknown>('passes/mine');
    return data;
  },

  async revoke(id: string): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.revokePass(id));
    const { data } = await http.post<unknown>(
      `passes/${encodeURIComponent(id)}/revoke`
    );
    return data;
  },
};
