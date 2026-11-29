import React from 'react';
import { ShieldCheck, WarningCircle, User } from '@phosphor-icons/react';
import type { DocCardValues } from './AadhaarCardMock';

interface PanCardMockProps {
  mode: 'edit' | 'preview';
  verified?: boolean;
  values: DocCardValues;
  onChange?: (patch: Partial<DocCardValues>) => void;
}

export const PanCardMock: React.FC<PanCardMockProps> = ({
  mode,
  verified = false,
  values,
  onChange,
}) => {
  const isEdit = mode === 'edit';
  const borderClass = verified
    ? 'border-emerald-500/45 bg-gradient-to-br from-sky-50 via-white to-mint/20'
    : 'border-amber-500/45 bg-gradient-to-br from-amber-50/70 via-white to-sky-50/40';

  return (
    <div className={`rounded-2xl border p-4 space-y-3 text-slate-900 shadow-sm ${borderClass}`}>
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-900/10">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-widest text-slate-500">
            Income Tax Department · Govt. of India
          </p>
          <p className="text-xs font-bold tracking-tight text-slate-900">Permanent Account Number</p>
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
        <div className="w-12 h-14 rounded-lg bg-slate-200/80 border border-slate-300 flex items-center justify-center text-slate-500 shrink-0">
          <User size={20} />
        </div>
        <div className="flex-1 min-w-0 space-y-1.5 text-xs">
          {isEdit ? (
            <>
              <input
                type="text"
                value={values.idNumber || ''}
                onChange={(e) => onChange?.({ idNumber: e.target.value.toUpperCase() })}
                placeholder="ABCDE1234F"
                maxLength={10}
                className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-300 font-mono uppercase tracking-widest text-xs"
              />
              <input
                type="text"
                value={values.name}
                onChange={(e) => onChange?.({ name: e.target.value })}
                placeholder="Cardholder Name"
                className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-xs"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={values.fatherName || ''}
                  onChange={(e) => onChange?.({ fatherName: e.target.value })}
                  placeholder="Father's Name"
                  className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-[11px]"
                />
                <input
                  type="date"
                  value={values.dob}
                  onChange={(e) => onChange?.({ dob: e.target.value })}
                  className="h-8 px-2 rounded-lg bg-white border border-slate-300 text-[11px]"
                />
              </div>
            </>
          ) : (
            <>
              <p className="font-mono text-sm font-bold tracking-[0.18em] text-slate-900">
                {(values.idNumber || 'EPKPS7419K').toUpperCase()}
              </p>
              <p className="font-semibold text-xs truncate">{values.name || 'Candidate'}</p>
              {values.fatherName && (
                <p className="text-[11px] text-slate-600 truncate">S/O {values.fatherName}</p>
              )}
              <p className="text-[11px] text-slate-500">DOB: {values.dob || '2003-08-14'}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
