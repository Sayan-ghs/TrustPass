import React, { useRef, useState } from 'react';
import {
  FileArrowUp,
  Plus,
  Check,
  CalendarBlank,
  MapPin,
  Sparkle,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { CallLetterScanner } from '../components/CallLetterScanner';
import { DOCUMENT_CATALOG } from '../mocks/data';
import type { EventItem, EventRequirement } from '../types';

interface EventFormProps {
  events: EventItem[];
  onCreated: (ev: EventItem) => void;
}

/**
 * Organizer EVENTS tab: create event form, required documents builder with mandatory toggles,
 * and call-letter parser via POST /api/events/parse.
 */
export const EventForm: React.FC<EventFormProps> = ({ events, onCreated }) => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('22 Dec 2026');
  const [venue, setVenue] = useState('Auditorium Hall A · Desk 01');
  const [requiredDocs, setRequiredDocs] = useState<EventRequirement[]>([
    { type: 'aadhaar', label: 'Aadhaar Card', mandatory: true, issuerPreferred: true },
    { type: 'pan', label: 'PAN Card', mandatory: true, issuerPreferred: true },
    { type: 'class_10', label: 'Class 10 Marksheet', mandatory: true, issuerPreferred: true },
    { type: 'class_12', label: 'Class 12 Marksheet', mandatory: true, issuerPreferred: true },
    { type: 'passport_photo', label: 'Passport Photo', mandatory: true, issuerPreferred: false },
  ]);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastCreatedEvent, setLastCreatedEvent] = useState<EventItem | null>(null);
  const parseInputRef = useRef<HTMLInputElement | null>(null);

  const toggleDocInList = (type: string, label: string) => {
    setRequiredDocs((prev) => {
      const exists = prev.find((d) => d.type === type);
      if (exists) {
        return prev.filter((d) => d.type !== type);
      }
      return [...prev, { type, label, mandatory: true }];
    });
  };

  const toggleMandatory = (type: string) => {
    setRequiredDocs((prev) =>
      prev.map((d) => (d.type === type ? { ...d, mandatory: !d.mandatory } : d))
    );
  };

  const handleParseCallLetter = async (file: File) => {
    setParsing(true);
    try {
      const res = await api.parseCallLetter(file);
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Parse failed');
      }
      setName(res.data.event?.name || '');
      setDate(res.data.event?.date || '');
      setVenue(res.data.event?.venue || '');
      setRequiredDocs(
        (res.data.requiredDocs || []).map((r) => ({
          type: r.type,
          label: r.type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          mandatory: r.mandatory,
        }))
      );
      toast.success(`Populated ${res.data.requiredDocs.length} required documents from call letter`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to parse call letter');
    } finally {
      setParsing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Enter an event name');
      return;
    }
    if (requiredDocs.length === 0) {
      toast.error('Select at least one required document');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createEvent({
        name,
        date,
        venue,
        requiredDocs,
      });
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Failed to create event');
      }
      onCreated(res.data);
      setLastCreatedEvent(res.data);
      setName('');
      toast.success(`Event "${res.data.name}" published · Room ID ${res.data.roomId || ''}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-6 items-start">
      {/* Create Event Builder */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[18px] bg-[#111215]/90 border border-white/12 p-5 md:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-amber">
              Event Requirement Builder
            </p>
            <h2 className="font-hud text-2xl uppercase tracking-wider text-white mt-1">
              Create Verification Event
            </h2>
          </div>

          <div>
            <input
              ref={parseInputRef}
              type="file"
              accept=".pdf,image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleParseCallLetter(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={parsing}
              onClick={() => setScannerOpen((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-amber/45 bg-amber/10 text-amber font-mono text-[11px] uppercase tracking-wider hover:bg-amber/20 transition-colors cursor-pointer"
            >
              <FileArrowUp size={15} />
              <span>{scannerOpen ? 'Close Scanner' : 'Scan Call Letter'}</span>
            </button>
          </div>
        </div>

        {scannerOpen && (
          <div className="pb-4 border-b border-white/10">
            <CallLetterScanner
              mode="organizer"
              onOrganizerEventCreated={(ev) => {
                onCreated(ev);
                setLastCreatedEvent(ev);
                setScannerOpen(false);
              }}
            />
          </div>
        )}

        {lastCreatedEvent?.roomId && (
          <div className="rounded-[14px] bg-mint/10 border border-mint/40 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-mint">
                Shareable Event Room ID
              </p>
              <p className="font-mono text-2xl font-bold tracking-[0.25em] text-white mt-0.5">
                {lastCreatedEvent.roomId}
              </p>
              <p className="text-xs text-white/70 mt-0.5">{lastCreatedEvent.name}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(lastCreatedEvent.roomId || '');
                toast.success('Room ID copied');
              }}
              className="px-3.5 py-2 rounded-full bg-mint text-ink font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
            >
              Copy ID
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="org-event-name"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Event Name
            </label>
            <input
              id="org-event-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Spring Software Placement Drive"
              className="w-full h-11 px-3.5 rounded-[12px] bg-black/55 border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="org-event-date"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Event Date
            </label>
            <input
              id="org-event-date"
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-11 px-3.5 rounded-[12px] bg-black/55 border border-white/15 text-sm text-white focus:border-amber focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="org-event-venue"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Verification Desk / Venue
            </label>
            <input
              id="org-event-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full h-11 px-3.5 rounded-[12px] bg-black/55 border border-white/15 text-sm text-white focus:border-amber focus:outline-none"
            />
          </div>
        </div>

        {/* Document catalog selector */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
              Required Documents ({requiredDocs.length} selected)
            </span>
            <button
              type="button"
              onClick={() => {
                const sample = new File(['Call letter text'], 'Spring_Drive_Notice.pdf', {
                  type: 'application/pdf',
                });
                void handleParseCallLetter(sample);
              }}
              className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-mint hover:underline cursor-pointer"
            >
              <Sparkle size={12} /> Auto-fill sample letter
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {DOCUMENT_CATALOG.map((item) => {
              const selected = requiredDocs.find((d) => d.type === item.type);
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => toggleDocInList(item.type, item.label)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-mint/15 border-mint/45 text-mint'
                      : 'bg-white/[0.03] border-white/12 text-white/70 hover:text-white hover:border-white/25'
                  }`}
                >
                  {selected ? <Check size={12} weight="bold" /> : <Plus size={12} />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mandatory toggles for selected requirements */}
        {requiredDocs.length > 0 && (
          <div className="rounded-[14px] bg-black/45 border border-white/10 divide-y divide-white/[0.06]">
            {requiredDocs.map((req) => (
              <div
                key={req.type}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <span className="text-xs font-medium text-white/90">{req.label}</span>
                <button
                  type="button"
                  onClick={() => toggleMandatory(req.type)}
                  className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer ${
                    req.mandatory
                      ? 'bg-amber/15 border-amber/40 text-amber'
                      : 'bg-white/5 border-white/15 text-mute'
                  }`}
                >
                  {req.mandatory ? 'Mandatory' : 'Optional'}
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-11 rounded-full bg-amber text-ink font-mono text-xs font-semibold uppercase tracking-wider hover:bg-amber/90 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {submitting ? 'Publishing Event…' : 'Publish Event Checklist'}
        </button>
      </form>

      {/* Active Events Directory */}
      <aside className="rounded-[18px] bg-[#111215]/90 border border-white/12 p-5 md:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="font-hud text-xl uppercase tracking-wider text-white">
            Active Events
          </h3>
          <span className="font-mono text-xs text-mint tabular">{events.length} LIVE</span>
        </div>

        <div className="space-y-3">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-[14px] bg-black/45 border border-white/10 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">{ev.name}</h4>
                <div className="flex items-center gap-2 shrink-0">
                  {ev.roomId && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ev.roomId || '');
                        toast.success(`Copied Room ID ${ev.roomId}`);
                      }}
                      className="font-mono text-[11px] font-bold tracking-widest text-amber bg-amber/15 border border-amber/40 px-2.5 py-0.5 rounded-full cursor-pointer"
                    >
                      ROOM {ev.roomId}
                    </button>
                  )}
                  <span className="font-mono text-[10px] uppercase tracking-wider text-mint tabular">
                    {ev.requiredDocs.length} DOCS
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-mute">
                <span className="inline-flex items-center gap-1">
                  <CalendarBlank size={13} /> {ev.date}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} /> {ev.venue}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ev.requiredDocs.slice(0, 5).map((r) => (
                  <span
                    key={r.type}
                    className="font-mono text-[10px] text-white/65 bg-white/[0.04] border border-white/8 px-2 py-0.5 rounded"
                  >
                    {r.label}
                  </span>
                ))}
                {ev.requiredDocs.length > 5 && (
                  <span className="font-mono text-[10px] text-mute px-1 py-0.5">
                    +{ev.requiredDocs.length - 5} more
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
};
