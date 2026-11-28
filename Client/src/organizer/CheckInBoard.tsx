import React, { useMemo, useState } from 'react';
import { Broadcast, CheckCircle, Flag, Prohibit } from '@phosphor-icons/react';
import type { CheckInEntry, DecisionStatus } from '../types';

interface CheckInBoardProps {
  checkins: CheckInEntry[];
}

/**
 * Live Check-In Board updated in real time via Socket.IO / BroadcastChannel
 * with Doto dot-matrix counters and filterable decision table.
 */
export const CheckInBoard: React.FC<CheckInBoardProps> = ({ checkins }) => {
  const [filter, setFilter] = useState<'all' | DecisionStatus>('all');

  const stats = useMemo(() => {
    const approved = checkins.filter((c) => c.decision === 'approved' && !c.revoked).length;
    const flagged = checkins.filter((c) => c.decision === 'flagged').length;
    const rejectedOrRevoked = checkins.filter(
      (c) => c.decision === 'rejected' || c.revoked
    ).length;
    return { approved, flagged, rejectedOrRevoked };
  }, [checkins]);

  const filtered = useMemo(() => {
    if (filter === 'all') return checkins;
    return checkins.filter((c) => c.decision === filter);
  }, [checkins, filter]);

  return (
    <div className="space-y-6">
      {/* Doto KPI Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[16px] bg-[#111215]/90 border border-white/12 p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
              Checked In
            </span>
            <CheckCircle size={18} weight="fill" className="text-mint" />
          </div>
          <div className="font-hud text-5xl font-bold text-mint tabular mt-2">
            {String(stats.approved).padStart(2, '0')}
          </div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/45 mt-1">
            Cleared passes at desk
          </p>
        </div>

        <div className="rounded-[16px] bg-[#111215]/90 border border-white/12 p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
              Flagged
            </span>
            <Flag size={18} weight="fill" className="text-amber" />
          </div>
          <div className="font-hud text-5xl font-bold text-amber tabular mt-2">
            {String(stats.flagged).padStart(2, '0')}
          </div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/45 mt-1">
            Manual secondary review
          </p>
        </div>

        <div className="rounded-[16px] bg-[#111215]/90 border border-white/12 p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
              Rejected / Revoked
            </span>
            <Prohibit size={18} weight="fill" className="text-rose" />
          </div>
          <div className="font-hud text-5xl font-bold text-rose tabular mt-2">
            {String(stats.rejectedOrRevoked).padStart(2, '0')}
          </div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/45 mt-1">
            Blocked or withdrawn
          </p>
        </div>
      </div>

      {/* Filter Bar & Live Table */}
      <div className="rounded-[18px] bg-[#111215]/90 border border-white/12 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Broadcast size={18} className="text-mint" />
            <h3 className="font-mono text-xs uppercase tracking-wider text-white">
              Live Check-In Stream
            </h3>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-full bg-black/50 border border-white/10">
            {(['all', 'approved', 'flagged', 'rejected'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-white text-ink font-semibold'
                    : 'text-mute hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-wider text-mute">
                <th className="py-3 px-5">Candidate</th>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4">Decision</th>
                <th className="py-3 px-4">Note</th>
                <th className="py-3 px-5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-5 text-center text-mute">
                    No check-ins match this filter yet.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.025] transition-colors">
                    <td className="py-3.5 px-5 font-medium text-white whitespace-nowrap">
                      {row.candidateName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-white/80 tabular whitespace-nowrap">
                      {row.shortCode}
                    </td>
                    <td className="py-3.5 px-4 text-white/70 whitespace-nowrap">
                      {row.eventName}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase tracking-wider border ${
                          row.revoked
                            ? 'bg-rose/15 border-rose/40 text-rose'
                            : row.decision === 'approved'
                              ? 'bg-mint/12 border-mint/35 text-mint'
                              : row.decision === 'flagged'
                                ? 'bg-amber/15 border-amber/40 text-amber'
                                : 'bg-rose/15 border-rose/40 text-rose'
                        }`}
                      >
                        {row.revoked ? 'Revoked' : row.decision}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-mute max-w-xs truncate">
                      {row.note || '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-[11px] text-white/60 tabular whitespace-nowrap">
                      {new Date(row.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
