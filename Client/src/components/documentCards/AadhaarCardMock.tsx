import React from 'react';
import { ShieldCheck, WarningCircle, User } from '@phosphor-icons/react';

export interface DocCardValues {
  name: string;
  dob: string;
  idNumber?: string;
  fatherName?: string;
  address?: string;
  boardOrUniversity?: string;
  rollNumber?: string;
  gradeSummary?: string;
  issuedOn?: string;
  expiresOn?: string;
  fileName?: string;
  notes?: string;
  fileSizeKB?: number;
}

interface CardProps {
  mode: 'edit' | 'preview';
  verified?: boolean;
  values: DocCardValues;
  onChange?: (patch: Partial<DocCardValues>) => void;
}

function formatAadhaarGroup(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '').slice(0, 12);
  if (!digits) return 'XXXX XXXX 4821';
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export const AadhaarCardMock: React.FC<CardProps> = ({
  mode,
  verified = false,
  values,
  onChange,
}) => {
  const isEdit = mode === 'edit';
  const borderClass = verified
    ? 'border-emerald-500/45 bg-gradient-to-br from-emerald-50/90 via-white to-mint/15'
    : 'border-amber-500/45 bg-gradient-to-br from-amber-50/70 via-white to-orange-50/50';

  return (
    <div className={`rounded-2xl border p-4 space-y-3 text-slate-900 shadow-sm ${borderClass}`}>
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-900/10">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-widest text-slate-500">
            Government of India · UIDAI
          </p>
          <p className="text-xs font-bold tracking-tight text-slate-900">Aadhaar Identity Card</p>
        </div>
        {verified ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-mint/30 border border-emerald-500/40 text-[10px] font-semibold text-emerald-900">
            <ShieldCheck size={12} weight="fill" className="text-emerald-600" />
            Government verified
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold text-amber-800">
            <WarningCircle size={12} weight="fill" className="text-amber-500" />
            Self declared
          </span>
        )}
      </div>

      <div className="flex items-start gap-3">
        <div className="w-14 h-16 rounded-xl bg-slate-200/80 border border-slate-300 flex items-center justify-center text-slate-500 shrink-0">
          <User size={24} />
        </div>
        <div className="flex-1 min-w-0 space-y-1.5 text-xs">
          {isEdit ? (
            <>
              <input
                type="text"
                value={values.name}
                onChange={(e) => onChange?.({ name: e.target.value })}
                placeholder="Full Name (as on Aadhaar)"
                className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-xs"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="date"
                  value={values.dob}
                  onChange={(e) => onChange?.({ dob: e.target.value })}
                  className="h-8 px-2 rounded-lg bg-white border border-slate-300 text-[11px]"
                />
                <input
                  type="text"
                  value={values.idNumber || ''}
                  onChange={(e) => onChange?.({ idNumber: e.target.value })}
                  placeholder="XXXX XXXX XXXX"
                  maxLength={14}
                  className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 font-mono text-[11px]"
                />
              </div>
              <input
                type="text"
                value={values.address || ''}
                onChange={(e) => onChange?.({ address: e.target.value })}
                placeholder="Address (optional)"
                className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-xs"
              />
            </>
          ) : (
            <>
              <p className="font-semibold text-sm truncate">{values.name || 'Candidate'}</p>
              <p className="text-[11px] text-slate-600">DOB: {values.dob || '2003-08-14'}</p>
              {values.address && <p className="text-[11px] text-slate-500 truncate">{values.address}</p>}
            </>
          )}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-900/10 flex items-center justify-between font-mono text-sm font-bold tracking-[0.18em] text-slate-800">
        <span>{formatAadhaarGroup(values.idNumber)}</span>
        <span className="text-[9px] font-normal tracking-wider uppercase text-slate-500">
          {verified ? 'UIDAI Signed' : 'Manual Entry'}
        </span>
      </div>
    </div>
  );
};
