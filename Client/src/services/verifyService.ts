import { http, USE_MOCK } from '../lib/api';
import { api as mockApi } from '../lib/legacyApi';
import type { DecisionStatus } from '../types';
import { unwrapMock } from './serviceUtils';

export interface DecisionPayload {
  decision: DecisionStatus;
  flags: string[];
  note: string;
}

export const verifyService = {
  async getPass(passId: string): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.verifyPass(passId));
    const { data } = await http.get<unknown>(
      `verify/${encodeURIComponent(passId)}`
    );
    return data;
  },

  async submitDecision(passId: string, payload: DecisionPayload): Promise<unknown> {
    if (USE_MOCK) {
      return unwrapMock(await mockApi.submitDecision(passId, payload));
    }
    const { data } = await http.post<unknown>(
      `verify/${encodeURIComponent(passId)}/decision`,
      payload
    );
    return data;
  },
};
