import { http, USE_MOCK } from '../lib/api';
import { api as mockApi } from '../lib/legacyApi';
import type { EventRequirement } from '../types';
import { unwrapMock } from './serviceUtils';

export interface CreateEventPayload {
  name: string;
  date: string;
  venue?: string;
  requiredDocs: EventRequirement[];
}

export const eventService = {
  async list(): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.getEvents());
    const { data } = await http.get<unknown>('events');
    return data;
  },

  async get(id: string): Promise<unknown> {
    if (USE_MOCK) {
      const events = unwrapMock(await mockApi.getEvents());
      const event = events.find((item) => item.id === id);
      if (!event) throw new Error('Event not found.');
      return event;
    }
    const { data } = await http.get<unknown>(`events/${encodeURIComponent(id)}`);
    return data;
  },

  async create(payload: CreateEventPayload): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.createEvent(payload));
    const { data } = await http.post<unknown>('events', payload);
    return data;
  },

  async parseCallLetter(file: File): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.parseCallLetter(file));
    const form = new FormData();
    form.append('file', file);
    const { data } = await http.post<unknown>('events/parse', form);
    return data;
  },

  async getReadiness(eventId: string): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.getEventReadiness(eventId));
    const { data } = await http.get<unknown>(
      `events/${encodeURIComponent(eventId)}/readiness`
    );
    return data;
  },

  async getCheckins(eventId: string): Promise<unknown> {
    if (USE_MOCK) return unwrapMock(await mockApi.getCheckIns(eventId));
    const { data } = await http.get<unknown>(
      `events/${encodeURIComponent(eventId)}/checkins`
    );
    return data;
  },
};
