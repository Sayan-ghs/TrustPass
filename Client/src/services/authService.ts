import { http, USE_MOCK } from '../lib/api';
import type { User, UserRole } from '../types';
import { api as mockApi } from '../lib/legacyApi';
import { unwrapMock } from './serviceUtils';

export interface AuthSession {
  token: string;
  user: User;
}

export interface StudentRegisterPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface StudentLoginPayload {
  email: string;
  password: string;
}

export interface OrganizerRegisterPayload {
  name: string;
  email: string;
  password: string;
  inviteCode: string;
  phone?: string;
}

export interface OrganizerLoginPayload {
  email: string;
  password: string;
}

export interface VerifyOtpPayload {
  phone: string;
  otp: string;
  role: UserRole;
  name?: string;
  email?: string;
}

export const authService = {
  async studentRegister(payload: StudentRegisterPayload): Promise<AuthSession> {
    if (USE_MOCK) {
      return unwrapMock(
        await mockApi.verifyOtp({
          phone: payload.phone || '+91 90000 00002',
          otp: '123456',
          role: 'candidate',
          name: payload.name,
          email: payload.email,
        })
      );
    }
    const { data } = await http.post<AuthSession>('auth/student/register', payload);
    return data;
  },

  async studentLogin(payload: StudentLoginPayload): Promise<AuthSession> {
    if (USE_MOCK) {
      return unwrapMock(
        await mockApi.verifyOtp({
          phone: '+91 90000 00002',
          otp: '123456',
          role: 'candidate',
          email: payload.email,
        })
      );
    }
    const { data } = await http.post<AuthSession>('auth/student/login', payload);
    return data;
  },

  async organizerRegister(payload: OrganizerRegisterPayload): Promise<AuthSession> {
    if (USE_MOCK) {
      return unwrapMock(
        await mockApi.verifyOtp({
          phone: payload.phone || '+91 90000 00001',
          otp: '123456',
          role: 'verifier',
          name: payload.name,
          email: payload.email,
        })
      );
    }
    const { data } = await http.post<AuthSession>('auth/organizer/register', payload);
    return data;
  },

  async organizerLogin(payload: OrganizerLoginPayload): Promise<AuthSession> {
    if (USE_MOCK) {
      return unwrapMock(
        await mockApi.verifyOtp({
          phone: '+91 90000 00001',
          otp: '123456',
          role: 'verifier',
          email: payload.email,
        })
      );
    }
    const { data } = await http.post<AuthSession>('auth/organizer/login', payload);
    return data;
  },

  async getMe(): Promise<User> {
    const { data } = await http.get<{ user: User }>('auth/me');
    return data.user;
  },

  async requestOtp(phone: string): Promise<{ sent: boolean; demoHint?: string }> {
    if (USE_MOCK) return unwrapMock(await mockApi.requestOtp(phone));
    const { data } = await http.post<{ sent: boolean }>('auth/otp', { phone });
    return data;
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthSession> {
    if (USE_MOCK) return unwrapMock(await mockApi.verifyOtp(payload));
    const { data } = await http.post<AuthSession>('auth/verify', payload);
    return data;
  },
};
