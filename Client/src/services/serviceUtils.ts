import type { ApiResponse } from '../types';
import toast from 'react-hot-toast';

export function unwrapMock<T>(response: ApiResponse<T>): T {
  if (!response.success || response.data === undefined) {
    const message = response.error || 'The request could not be completed.';
    toast.error(message);
    throw new Error(message);
  }
  return response.data;
}
