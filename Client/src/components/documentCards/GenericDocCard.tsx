import React from 'react';
import { FileText, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import type { DocCardValues } from './AadhaarCardMock';

interface GenericDocCardProps {
  docType: string;
  mode: 'edit' | 'preview';
  verified?: boolean;
  values: DocCardValues;
  onChange?: (patch: Partial<DocCardValues>) => void;
}

export const GenericDocCard: React.FC<GenericDocCardProps> = ({
  docType,
  mode,
  verified = false,
  values,
  onChange,
}) => {
  const isEdit = mode === 'edit';
  const label = docType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div
      className={`rounded-2xl border p-4 space-y-2.5 text-slate-900 shadow-sm ${
        verified
          ? 'border-emerald-500/45 bg-emerald-50/50'
          : 'border-amber-500/45 bg-amber-50/50'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          <FileText size={16} className="text-slate-600" />
          {label}
        </span>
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

      {isEdit ? (
        <div className="space-y-1.5 text-xs">
          <input
            type="text"
            value={values.name}
            onChange={(e) => onChange?.({ name: e.target.value })}
            placeholder="Holder Name"
            className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="date"
              value={values.expiresOn || ''}
              onChange={(e) => onChange?.({ expiresOn: e.target.value })}
              placeholder="Expiry Date"
              className="h-8 px-2 rounded-lg bg-white border border-slate-300 text-[11px]"
            />
            <input
              type="text"
              value={values.notes || ''}
              onChange={(e) => onChange?.({ notes: e.target.value })}
              placeholder="Notes"
              className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-[11px]"
            />
          </div>
        </div>
      ) : (
        <div className="text-xs text-slate-600 space-y-0.5">
          <p className="font-semibold text-slate-900">{values.name || 'Candidate'}</p>
          {values.fileName && <p className="text-[11px] truncate">{values.fileName}</p>}
          {values.notes && <p className="text-[11px] text-slate-500">{values.notes}</p>}
        </div>
      )}
    </div>
  );
};
