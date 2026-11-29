import React from 'react';
import { ShieldCheck, WarningCircle, GraduationCap } from '@phosphor-icons/react';
import type { DocCardValues } from './AadhaarCardMock';

interface MarksheetMockProps {
  docType: string;
  mode: 'edit' | 'preview';
  verified?: boolean;
  values: DocCardValues;
  onChange?: (patch: Partial<DocCardValues>) => void;
}

const TITLE_MAP: Record<string, string> = {
  marksheet_10: 'Class X Secondary Certificate',
  marksheet_12: 'Class XII Senior Secondary Certificate',
  degree_certificate: 'University Degree / Transcript',
};

export const MarksheetMock: React.FC<MarksheetMockProps> = ({
  docType,
  mode,
  verified = false,
  values,
  onChange,
}) => {
  const isEdit = mode === 'edit';
  const title = TITLE_MAP[docType] || 'Academic Certificate';
  const borderClass = verified
    ? 'border-emerald-500/45 bg-gradient-to-br from-emerald-50/70 via-white to-mint/15'
    : 'border-amber-500/45 bg-gradient-to-br from-amber-50/70 via-white to-slate-50';

  return (
    <div className={`rounded-2xl border p-4 space-y-2.5 text-slate-900 shadow-sm ${borderClass}`}>
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-900/10">
        <div className="flex items-center gap-2 min-w-0">
          <GraduationCap size={18} className="text-slate-700 shrink-0" />
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-widest text-slate-500 truncate">
              {values.boardOrUniversity || 'CBSE / University Board'}
            </p>
            <p className="text-xs font-bold text-slate-900 truncate">{title}</p>
          </div>
        </div>
        {verified ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-mint/30 border border-emerald-500/40 text-[10px] font-semibold text-emerald-900 shrink-0">
            <ShieldCheck size={12} weight="fill" className="text-emerald-600" />
            Government verified
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold text-amber-800 shrink-0">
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
            placeholder="Student Name"
            className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={values.boardOrUniversity || ''}
              onChange={(e) => onChange?.({ boardOrUniversity: e.target.value })}
              placeholder="Board / University"
              className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-[11px]"
            />
            <input
              type="text"
              value={values.rollNumber || ''}
              onChange={(e) => onChange?.({ rollNumber: e.target.value })}
              placeholder="Roll No / Reg No"
              className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 font-mono text-[11px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={values.gradeSummary || ''}
              onChange={(e) => onChange?.({ gradeSummary: e.target.value })}
              placeholder="CGPA / % (e.g. 92.4%)"
              className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-[11px]"
            />
            <input
              type="date"
              value={values.issuedOn || ''}
              onChange={(e) => onChange?.({ issuedOn: e.target.value })}
              className="h-8 px-2 rounded-lg bg-white border border-slate-300 text-[11px]"
            />
          </div>
        </div>
      ) : (
        <div className="text-xs space-y-1">
          <p className="font-semibold">{values.name || 'Candidate'}</p>
          <p className="text-[11px] text-slate-600">
            Roll: <span className="font-mono">{values.rollNumber || values.idNumber || 'Verified'}</span>
            {values.gradeSummary ? ` · ${values.gradeSummary}` : ''}
          </p>
          {values.issuedOn && (
            <p className="text-[11px] text-slate-500">Issued: {values.issuedOn}</p>
          )}
        </div>
      )}
    </div>
  );
};
