import React, { useState } from 'react';
import { ArrowRight, CalendarBlank, Key } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import type { EventItem } from '../types';

interface JoinEventCardProps {
  hasJoinedEvents?: boolean;
  onJoined: (event: EventItem) => void;
}

export const JoinEventCard: React.FC<JoinEventCardProps> = ({
  hasJoinedEvents = false,
  onJoined,
}) => {
  const [roomInput, setRoomInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [joining, setJoining] = useState(false);
  const [foundEvent, setFoundEvent] = useState<EventItem | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomInput.trim().toUpperCase();
    if (!code) {
      toast.error('Enter an event Room ID');
      return;
    }
    setLookingUp(true);
    setFoundEvent(null);
    try {
      const res = await api.getEventByRoom(code);
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Event room not found');
      }
      setFoundEvent(res.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || (err instanceof Error ? err.message : 'Room not found'));
    } finally {
      setLookingUp(false);
    }
  };

  const handleJoin = async () => {
    if (!foundEvent) return;
    setJoining(true);
    try {
      const res = await api.joinEvent(foundEvent.id);
      if (!res.success) {
        throw new Error(res.error || 'Could not join event');
      }
      toast.success(`Joined "${foundEvent.name}"`);
      const joined = foundEvent;
      setFoundEvent(null);
      setRoomInput('');
      onJoined(joined);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || (err instanceof Error ? err.message : 'Could not join event'));
    } finally {
      setJoining(false);
    }
  };

  return (
    <section className="backdrop-blur-2xl bg-white/55 border border-white/75 rounded-[24px] p-4 shadow-[0_14px_34px_rgba(80,90,140,0.12)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-700 font-semibold">
          <Key size={14} className="text-emerald-700" />
          {hasJoinedEvents ? 'Join another event' : "You haven't joined an event yet"}
        </span>
        <span className="text-[11px] text-slate-500">Enter event code</span>
      </div>

      <form onSubmit={handleLookup} className="flex items-center gap-2">
        <input
          type="text"
          value={roomInput}
          onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
          placeholder="Enter event code (e.g. K7M9P2)"
          maxLength={12}
          className="flex-1 h-10 px-3.5 rounded-full bg-white/80 border border-slate-900/12 font-mono text-xs uppercase tracking-widest text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
        />
        <button
          type="submit"
          disabled={lookingUp}
          className="h-10 px-4 rounded-full bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <span>{lookingUp ? 'Finding…' : 'Find'}</span>
          <ArrowRight size={13} weight="bold" />
        </button>
      </form>

      {foundEvent && (
        <div className="rounded-2xl bg-white/85 border border-emerald-500/30 p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">{foundEvent.name}</p>
            <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1">
                <CalendarBlank size={12} /> {foundEvent.date}
              </span>
              <span>· {foundEvent.requiredDocs.length} required docs</span>
            </p>
          </div>
          <button
            type="button"
            disabled={joining}
            onClick={() => void handleJoin()}
            className="h-9 px-4 rounded-full bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {joining ? 'Joining…' : 'Join'}
          </button>
        </div>
      )}
    </section>
  );
};
