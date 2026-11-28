import { io, type Socket } from 'socket.io-client';
import { USE_MOCK } from './api';
import { BROADCAST_CHANNEL_NAME } from '../mocks/data';
import type { CheckInEntry } from '../types';

export interface LiveEventHandlers {
  onCheckIn?: (entry: CheckInEntry) => void;
  onPassRevoked?: (data: { passId: string; shortCode?: string }) => void;
}

/**
 * Connects to Socket.IO in live backend mode, or subscribes to BroadcastChannel
 * and window events in mock mode for live cross-tab check-ins and revocations.
 */
export function subscribeLiveBoard(handlers: LiveEventHandlers): () => void {
  if (!USE_MOCK) {
    const url = import.meta.env.VITE_API_URL || window.location.origin;
    const token = localStorage.getItem('trustpass_token') || '';
    const socket: Socket = io(url, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    if (handlers.onCheckIn) {
      socket.on('checkin:new', handlers.onCheckIn);
    }
    if (handlers.onPassRevoked) {
      socket.on('pass:revoked', handlers.onPassRevoked);
    }

    return () => {
      socket.disconnect();
    };
  }

  let channel: BroadcastChannel | null = null;
  const dispatch = (type: string, payload: unknown) => {
    if (type === 'checkin:new' && handlers.onCheckIn) {
      handlers.onCheckIn(payload as CheckInEntry);
    }
    if (type === 'pass:revoked' && handlers.onPassRevoked) {
      handlers.onPassRevoked(payload as { passId: string; shortCode?: string });
    }
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type) {
          dispatch(event.data.type, event.data.payload);
        }
      };
    } catch {
      channel = null;
    }
  }

  const onLocalEvent = (event: Event) => {
    const detail = (event as CustomEvent<{ type: string; payload: unknown }>).detail;
    if (detail?.type) {
      dispatch(detail.type, detail.payload);
    }
  };

  window.addEventListener('trustpass:live', onLocalEvent);

  return () => {
    window.removeEventListener('trustpass:live', onLocalEvent);
    if (channel) channel.close();
  };
}
