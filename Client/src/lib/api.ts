import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import toast from 'react-hot-toast';
import type { ApiResponse } from '../types';
import { api } from './legacyApi';

interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: string | null;
}

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    trustPassRequestPending?: boolean;
  }
}

const configuredUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const SERVER_URL = configuredUrl.replace(/\/api$/i, '');
const API_BASE_URL = SERVER_URL ? `${SERVER_URL}/api` : '/api';

export const USE_MOCK =
  import.meta.env.VITE_USE_MOCK === 'true' ||
  (!SERVER_URL && import.meta.env.VITE_USE_MOCK !== 'false');

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});

let activeRequestCount = 0;
const loadingListeners = new Set<() => void>();

function notifyLoadingListeners(): void {
  loadingListeners.forEach((listener) => listener());
}

function settleRequest(config?: InternalAxiosRequestConfig): void {
  if (!config?.trustPassRequestPending) return;
  config.trustPassRequestPending = false;
  activeRequestCount = Math.max(0, activeRequestCount - 1);
  notifyLoadingListeners();
}

function clearSessionAndRedirect(): void {
  localStorage.removeItem('trustpass_token');
  localStorage.removeItem('trustpass_user');
  if (typeof window !== 'undefined' && window.location.pathname !== '/signin') {
    window.location.assign('/signin');
  }
}

function notifyRequestError(message: string, status?: number): void {
  toast.error(message);
  if (status === 401) clearSessionAndRedirect();
}

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('trustpass_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.trustPassRequestPending = true;
  activeRequestCount += 1;
  notifyLoadingListeners();
  return config;
});

http.interceptors.response.use(
  (response) => {
    settleRequest(response.config);
    const envelope = response.data as ApiEnvelope;
    if (!envelope || typeof envelope !== 'object' || typeof envelope.success !== 'boolean') {
      const error = new Error('The server returned an invalid response.');
      notifyRequestError(error.message, response.status);
      throw error;
    }
    if (!envelope.success) {
      const message =
        typeof envelope.error === 'string' && envelope.error.trim()
          ? envelope.error
          : 'The request could not be completed.';
      notifyRequestError(message, response.status);
      throw new Error(message);
    }
    response.data = envelope.data;
    return response;
  },
  (error: AxiosError<ApiEnvelope>) => {
    settleRequest(error.config);
    const status = error.response?.status;
    const serverMessage = error.response?.data?.error;
    const message =
      typeof serverMessage === 'string' && serverMessage.trim()
        ? serverMessage
        : status
          ? `Request failed (${status}).`
          : error.message || 'Unable to reach the server.';
    notifyRequestError(message, status);
    return Promise.reject(new Error(message));
  }
);

export function getApiLoadingSnapshot(): boolean {
  return activeRequestCount > 0;
}

export function subscribeToApiLoading(listener: () => void): () => void {
  loadingListeners.add(listener);
  return () => loadingListeners.delete(listener);
}

export { api };
