import React from 'react';
import { Camera, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import type { DocCardValues } from './AadhaarCardMock';

interface PhotoCardMockProps {
  mode: 'edit' | 'preview';
  verified?: boolean;
  values: DocCardValues;
  onChange?: (patch: Partial<DocCardValues>) => void;
}

export const PhotoCardMock: React.FC<PhotoCardMockProps> = ({
  mode,
  verified = false,
  values,
  onChange,
}) => {
  const isEdit = mode === 'edit';
  const sizeOk =
    typeof values.fileSizeKB !== 'number' ||
    (values.fileSizeKB >= 20 && values.fileSizeKB <= 200);

  return (
    <div
      className={`rounded-2xl border p-4 space-y-2.5 text-slate-900 shadow-sm ${
        verified
          ? 'border-emerald-500/45 bg-emerald-50/50'
          : 'border-amber-500/45 bg-amber-50/50'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold">Passport Photograph</span>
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

      <div className="flex items-center gap-3">
        <div className="w-16 h-20 rounded-xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-slate-400 shrink-0">
          <Camera size={22} />
          <span className="text-[9px] font-mono mt-1">35×45 mm</span>
        </div>
        <div className="flex-1 space-y-1.5 text-xs">
          {isEdit ? (
            <input
              type="text"
              value={values.name}
              onChange={(e) => onChange?.({ name: e.target.value })}
              placeholder="Candidate Name"
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-xs"
            />
          ) : (
            <p className="font-semibold">{values.name || 'Candidate Photo'}</p>
          )}
          <p className={`text-[11px] ${sizeOk ? 'text-slate-500' : 'text-rose-600 font-medium'}`}>
            Recommended: 20–200 KB · White background
            {typeof values.fileSizeKB === 'number' ? ` (Current: ${values.fileSizeKB} KB)` : ''}
          </p>
        </div>
      </div>
    </div>
  );
};
