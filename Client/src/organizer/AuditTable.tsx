import React, { useMemo, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import type { AuditEntry } from '../types';

interface AuditTableProps {
  entries: AuditEntry[];
}

/**
 * Organizer AUDIT tab: searchable cryptographic access log showing who viewed what and when.
 */
export const AuditTable: React.FC<AuditTableProps> = ({ entries }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.candidateName.toLowerCase().includes(q) ||
        e.verifierName.toLowerCase().includes(q) ||
        e.passShortCode.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q)
    );
  }, [entries, query]);

  return (
    <div className="rounded-[18px] bg-[#111215]/90 border border-white/12 overflow-hidden">
      <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-amber">
            Immutable Disclosure Log
          </p>
          <h3 className="font-hud text-xl uppercase tracking-wider text-white mt-0.5">
            Verification Audit Trail
          </h3>
        </div>

        <div className="relative w-full sm:w-64">
          <MagnifyingGlass
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-mute"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by candidate, code…"
            aria-label="Filter audit entries"
            className="w-full h-9 pl-9 pr-3 rounded-full bg-black/55 border border-white/12 text-xs text-white placeholder:text-white/35 focus:border-amber focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-wider text-mute">
              <th className="py-3 px-5">Timestamp</th>
              <th className="py-3 px-4">Verifier</th>
              <th className="py-3 px-4">Candidate / Code</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Documents Viewed</th>
              <th className="py-3 px-5 text-right">Merkle Root</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 px-5 text-center text-mute">
                  No audit records found.
                </td>
              </tr>
            ) : (
              filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-white/[0.025]">
                  <td className="py-3.5 px-5 font-mono text-[11px] text-white/65 tabular whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleString([], {
                      month: 'short',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="text-white font-medium">{entry.verifierName}</div>
                    <div className="font-mono text-[10px] text-mute">{entry.verifierRole}</div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="text-white">{entry.candidateName}</div>
                    <div className="font-mono text-[10px] text-white/55 tabular">
                      Code {entry.passShortCode}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                        entry.action === 'APPROVED' || entry.action === 'VERIFIED'
                          ? 'text-mint'
                          : entry.action === 'FLAGGED'
                            ? 'text-amber'
                            : 'text-rose'
                      }`}
                    >
                      {entry.action}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-white/70 max-w-xs truncate">
                    {entry.documentsViewed.length > 0
                      ? entry.documentsViewed.join(', ')
                      : 'Metadata only'}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-[11px] text-white/60 tabular whitespace-nowrap">
                    {entry.merkleRootShort}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
