import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle,
  WarningCircle,
  XCircle,
  Warning,
  CaretDown,
  CaretUp,
  CalendarBlank,
  MapPin,
  UploadSimple,
} from '@phosphor-icons/react';
import type { EventItem, EventReadiness, ReadinessStatus } from '../types';

interface EventCardProps {
  events: EventItem[];
  selectedEventId: string;
  onSelectEvent: (eventId: string) => void;
  readiness: EventReadiness | null;
  expanded: boolean;
  onToggleExpand: () => void;
  onQuickUploadType: (docType: string) => void;
}

const STATUS_META: Record<
  ReadinessStatus,
  { label: string; dot: string; text: string }
> = {
  ready: { label: 'Government verified', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  self_declared: { label: 'Self declared', dot: 'bg-amber', text: 'text-amber-700' },
  missing: { label: 'Missing', dot: 'bg-rose', text: 'text-rose-700' },
  problem: { label: 'Mismatch', dot: 'bg-rose', text: 'text-rose-700' },
};

function StatusIcon({ status }: { status: ReadinessStatus }) {
  if (status === 'ready') {
    return <CheckCircle size={18} weight="fill" className="text-emerald-600 shrink-0" />;
  }
  if (status === 'self_declared') {
    return <WarningCircle size={18} weight="fill" className="text-amber-500 shrink-0" />;
  }
  if (status === 'problem') {
    return <Warning size={18} weight="fill" className="text-rose-600 shrink-0" />;
  }
  return <XCircle size={18} weight="fill" className="text-rose-500 shrink-0" />;
}

/**
 * Expandable frosted-glass Event readiness card using Motion layoutId transitions.
 */
export const EventCard: React.FC<EventCardProps> = ({
  events,
  selectedEventId,
  onSelectEvent,
  readiness,
  expanded,
  onToggleExpand,
  onQuickUploadType,
}) => {
  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  if (!currentEvent) return null;

  return (
    <motion.section
      layout
      layoutId="student-event-card"
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      className="backdrop-blur-2xl bg-white/55 border border-white/70 rounded-[28px] shadow-[0_20px_60px_rgba(80,90,140,0.16)] overflow-hidden"
    >
      {/* Header row (tap to expand/collapse) */}
      <div className="p-5">
        {events.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-3 border-b border-slate-900/8">
            {events.map((ev) => {
              const active = ev.id === currentEvent.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent(ev.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-white/60 text-slate-600 hover:bg-white'
                  }`}
                >
                  {ev.name}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CalendarBlank size={13} />
                {currentEvent.date}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular">{currentEvent.requiredDocs.length} required</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 truncate">
                <MapPin size={13} />
                {currentEvent.venue}
              </span>
            </div>
            <h2 className="text-[19px] font-semibold text-slate-900 tracking-tight mt-1">
              {currentEvent.name}
            </h2>
            {readiness && (
              <div className="mt-2.5 flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full bg-slate-900/10 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-emerald-500"
                    initial={false}
                    animate={{ width: `${readiness.scorePercent}%` }}
                    transition={{ duration: 0.45 }}
                  />
                </div>
                <span className="font-mono text-xs font-semibold text-slate-700 tabular shrink-0">
                  {readiness.readyCount}/{readiness.totalCount} ready
                </span>
              </div>
            )}
          </div>

          <span className="w-9 h-9 rounded-full bg-white/75 border border-white flex items-center justify-center text-slate-700 shrink-0 mt-0.5">
            {expanded ? <CaretUp size={16} weight="bold" /> : <CaretDown size={16} weight="bold" />}
          </span>
        </button>
      </div>

      {/* Expanded checklist & mismatch alerts */}
      <AnimatePresence initial={false}>
        {expanded && readiness && (
          <motion.div
            key="expanded-checklist"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="border-t border-slate-900/8 px-5 pb-5 pt-4 space-y-4"
          >
            {/* Mismatch Alerts */}
            {readiness.mismatches.length > 0 && (
              <div className="space-y-2">
                {readiness.mismatches.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-[18px] bg-rose-500/10 border border-rose-500/25 p-3.5 text-xs text-rose-950"
                  >
                    <div className="flex items-center gap-2 font-semibold text-rose-700">
                      <Warning size={15} weight="fill" />
                      <span>Mismatch detected · {alert.field}</span>
                    </div>
                    <p className="mt-1 text-rose-900/85 leading-relaxed">{alert.detail}</p>
                    <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-rose-700/80">
                      {alert.docs.join(' vs ')}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Already in your vault vs You still need to add */}
            {(() => {
              const inVault = readiness.items.filter(
                (i) => i.status === 'ready' || i.status === 'self_declared'
              );
              const needed = readiness.items.filter(
                (i) => i.status === 'missing' || i.status === 'problem'
              );
              const renderRow = (item: (typeof readiness.items)[number]) => {
                const meta = STATUS_META[item.status];
                return (
                  <div
                    key={item.type}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5">
                        <StatusIcon status={item.status} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {item.label}
                          </span>
                          {item.mandatory && (
                            <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500">
                              Required
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                          <span className={`font-medium ${meta.text}`}>{meta.label}</span>
                          {item.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.note}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {(item.status === 'missing' || item.status === 'problem') && (
                      <button
                        type="button"
                        onClick={() => onQuickUploadType(item.type)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-medium whitespace-nowrap shrink-0 hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <UploadSimple size={12} weight="bold" />
                        <span>{item.status === 'missing' ? 'Add' : 'Replace'}</span>
                      </button>
                    )}
                  </div>
                );
              };

              return (
                <div className="space-y-4">
                  {inVault.length > 0 && (
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-700 font-semibold mb-1">
                        Already in your vault ({inVault.length})
                      </p>
                      <div className="divide-y divide-slate-900/6">{inVault.map(renderRow)}</div>
                    </div>
                  )}
                  {needed.length > 0 && (
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-rose-700 font-semibold mb-1">
                        You still need to add ({needed.length})
                      </p>
                      <div className="divide-y divide-slate-900/6">{needed.map(renderRow)}</div>
                    </div>
                  )}
                </div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
