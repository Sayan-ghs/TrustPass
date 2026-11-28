import { useSyncExternalStore } from 'react';
import { getApiLoadingSnapshot, subscribeToApiLoading } from './api';

export function useApiLoading(): boolean {
  return useSyncExternalStore(
    subscribeToApiLoading,
    getApiLoadingSnapshot,
    () => false
  );
}
