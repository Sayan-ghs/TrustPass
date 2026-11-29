import React from 'react';
import { CheckCircle, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import type { VerificationStatusInfo } from '../types';

interface VerificationBadgeProps {
  info: VerificationStatusInfo | null;
  fallbackStatus?: 'unverified' | 'partial' | 'verified';
  compact?: boolean;
}

export const VerificationBadge: React.FC<VerificationBadgeProps> = ({
  info,
  fallbackStatus = 'unverified',
  compact = false,
}) => {
  const status = info?.status || fallbackStatus;

  if (status === 'verified') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint/25 border border-emerald-500/40 text-emerald-900 text-xs font-semibold">
        <CheckCircle size={15} weight="fill" className="text-emerald-600 shrink-0" />
        <span>Verified</span>
      </div>
    );
  }

  if (status === 'partial') {
    const countLabel = info
      ? `${info.satisfiedCount} of ${info.requiredCount} verified documents added`
      : 'Partially verified';
    return (
      <div className="inline-flex flex-col gap-0.5">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-800 text-xs font-semibold w-fit">
          <WarningCircle size={15} weight="fill" className="text-amber-500 shrink-0" />
          <span>{countLabel}</span>
        </span>
        {!compact && info && info.missingTypes.length > 0 && (
          <span className="text-[11px] text-slate-500 pl-1">
            Missing: {info.missingTypes.join(', ')}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/80 border border-slate-300 text-slate-700 text-xs font-medium">
      <ShieldCheck size={15} className="text-slate-500 shrink-0" />
      <span>Unverified</span>
    </div>
  );
};
