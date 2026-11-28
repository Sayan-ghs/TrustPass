import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import toast from 'react-hot-toast';
import { BROADCAST_CHANNEL_NAME } from '../mocks/data';
import type { CheckInEntry } from '../types';
import { SERVER_URL, USE_MOCK } from './api';

export interface LiveEventHandlers {
  onCheckIn?: (entry: CheckInEntry) => void;
  onPassRevoked?: (data: { passId: string; shortCode?: string }) => void;
  onPassViewed?: (data: { passId: string; verifierId: string; viewedAt: string }) => void;
}

export interface SocketRooms {
  eventId?: string;
  passId?: string;
}

interface RoomAcknowledgement {
  success: boolean;
  error?: string;
}

export function connectSocket(): Socket | null {
  if (USE_MOCK) return null;
  const token = localStorage.getItem('trustpass_token') || '';
  return io(SERVER_URL || window.location.origin, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });
}

function joinRoom(
  socket: Socket,
  event: 'join:event' | 'join:pass',
  idKey: 'eventId' | 'passId',
  id: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.emit(event, { [idKey]: id }, (result: RoomAcknowledgement) => {
      if (result?.success) {
        resolve();
        return;
      }
      reject(new Error(result?.error || `Could not join ${idKey} room.`));
    });
  });
}

export function joinEventRoom(socket: Socket, eventId: string): Promise<void> {
  return joinRoom(socket, 'join:event', 'eventId', eventId);
}

export function joinPassRoom(socket: Socket, passId: string): Promise<void> {
  return joinRoom(socket, 'join:pass', 'passId', passId);
}

export function subscribeLiveBoard(
  handlers: LiveEventHandlers,
  rooms: SocketRooms = {}
): () => void {
  if (!USE_MOCK) {
    const socket = connectSocket();
    if (!socket) return () => undefined;

    if (handlers.onCheckIn) socket.on('checkin:new', handlers.onCheckIn);
    if (handlers.onPassRevoked) socket.on('pass:revoked', handlers.onPassRevoked);
    if (handlers.onPassViewed) socket.on('pass:viewed', handlers.onPassViewed);
    socket.once('connect_error', (error) => toast.error(error.message));

    if (rooms.eventId) {
      void joinEventRoom(socket, rooms.eventId).catch((error: Error) =>
        toast.error(error.message)
      );
    }
    if (rooms.passId) {
      void joinPassRoom(socket, rooms.passId).catch((error: Error) =>
        toast.error(error.message)
      );
    }

    return () => socket.disconnect();
  }

  const dispatch = (type: string, payload: unknown) => {
    if (
      type === 'checkin:new' &&
      handlers.onCheckIn &&
      (!rooms.eventId ||
        (typeof payload === 'object' &&
          payload !== null &&
          'eventId' in payload &&
          payload.eventId === rooms.eventId))
    ) {
      handlers.onCheckIn(payload as CheckInEntry);
    }
    if (
      type === 'pass:revoked' &&
      handlers.onPassRevoked &&
      (!rooms.passId ||
        (typeof payload === 'object' &&
          payload !== null &&
          'passId' in payload &&
          payload.passId === rooms.passId))
    ) {
      handlers.onPassRevoked(payload as { passId: string; shortCode?: string });
    }
    if (type === 'pass:viewed' && handlers.onPassViewed) {
      handlers.onPassViewed(
        payload as { passId: string; verifierId: string; viewedAt: string }
      );
    }
  };

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type) dispatch(event.data.type, event.data.payload);
      };
    } catch {
      channel = null;
    }
  }

  const onLocalEvent = (event: Event) => {
    const detail = (event as CustomEvent<{ type: string; payload: unknown }>).detail;
    if (detail?.type) dispatch(detail.type, detail.payload);
  };
  window.addEventListener('trustpass:live', onLocalEvent);

  return () => {
    window.removeEventListener('trustpass:live', onLocalEvent);
    if (channel) channel.close();
  };
}

export function useCheckins(
  eventId: string | undefined,
  onCheckIn: (entry: CheckInEntry) => void
): void {
  const handlerRef = useRef(onCheckIn);
  handlerRef.current = onCheckIn;

  useEffect(() => {
    if (!eventId) return undefined;
    return subscribeLiveBoard(
      { onCheckIn: (entry) => handlerRef.current(entry) },
      { eventId }
    );
  }, [eventId]);
}

export function usePassStatus(
  passId: string | undefined,
  onPassRevoked: (data: { passId: string; shortCode?: string }) => void
): void {
  const handlerRef = useRef(onPassRevoked);
  handlerRef.current = onPassRevoked;

  useEffect(() => {
    if (!passId) return undefined;
    return subscribeLiveBoard(
      { onPassRevoked: (data) => handlerRef.current(data) },
      { passId }
    );
  }, [passId]);
}
