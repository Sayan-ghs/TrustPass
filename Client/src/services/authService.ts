import { http, USE_MOCK } from '../lib/api';
import type { User, UserRole } from '../types';
import { api as mockApi } from '../lib/legacyApi';
import { unwrapMock } from './serviceUtils';

export interface VerifyOtpPayload {
  phone: string;
  otp: string;
  role: UserRole;
  name?: string;
  email?: string;
}

export interface OtpVerification {
  token: string;
  user: User;
}

export const authService = {
  async requestOtp(phone: string): Promise<{ sent: boolean; demoHint?: string }> {
    if (USE_MOCK) return unwrapMock(await mockApi.requestOtp(phone));
    const { data } = await http.post<{ sent: boolean }>('auth/otp', { phone });
    return data;
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<OtpVerification> {
    if (USE_MOCK) return unwrapMock(await mockApi.verifyOtp(payload));
    const { data } = await http.post<OtpVerification>('auth/verify', payload);
    return data;
  },
};
