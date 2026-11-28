import React from 'react';
import { CheckCircle, WarningCircle, ShieldCheck } from '@phosphor-icons/react';

const VERIFY_ROWS = [
  { name: 'Aadhaar Card', status: 'verified', meta: 'UIDAI' },
  { name: 'PAN Card', status: 'verified', meta: 'ITD' },
  { name: 'Class 10 Marksheet', status: 'verified', meta: 'CBSE' },
  { name: 'Class 12 Marksheet', status: 'verified', meta: 'CBSE' },
  { name: 'Sem 7 Transcript', status: 'verified', meta: 'NIT' },
  { name: 'Passport Photo', status: 'self', meta: '600px' },
  { name: 'Drive Call Letter', status: 'verified', meta: 'Cell' },
  { name: 'Verified Resume', status: 'self', meta: 'PDF' },
  { name: 'Institute ID Card', status: 'verified', meta: 'Reg' },
];

/**
 * Verifier readout screen rendered inside Phone3D in Scene 5 (Tiny World).
 */
export const VerifyScreen: React.FC = () => {
  return (
    <div className="w-full h-full bg-[#0F1114] text-white pt-9 pb-3 px-3.5 flex flex-col justify-between select-none">
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <ShieldCheck size={14} weight="fill" className="text-mint" />
          <span className="font-mono text-[9px] uppercase tracking-wider text-mint">
            Verifier Result
          </span>
        </div>
        <span className="font-mono text-[9px] text-white/60 tabular">9 / 9</span>
      </div>

      <div className="flex-1 flex flex-col justify-between py-2">
        {VERIFY_ROWS.map((row) => (
          <div
            key={row.name}
            className="flex items-center justify-between gap-1.5 py-1 border-b border-white/[0.06] last:border-b-0"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {row.status === 'verified' ? (
                <CheckCircle size={13} weight="fill" className="text-mint shrink-0" />
              ) : (
                <WarningCircle size={13} weight="fill" className="text-amber shrink-0" />
              )}
              <span className="text-[10px] font-medium text-white/92 truncate">
                {row.name}
              </span>
            </div>
            <span
              className={`font-mono text-[8px] uppercase tracking-wider shrink-0 ${
                row.status === 'verified' ? 'text-mint/85' : 'text-amber'
              }`}
            >
              {row.meta}
            </span>
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-white/10 flex items-center justify-between">
        <span className="font-mono text-[8px] uppercase tracking-wider text-white/55">
          Merkle Valid
        </span>
        <span className="font-mono text-[9px] uppercase tracking-wider text-mint font-semibold">
          All Clear
        </span>
      </div>
    </div>
  );
};
