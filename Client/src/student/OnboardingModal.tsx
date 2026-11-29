import React, { useState } from 'react';
import { ShieldCheck, Bank } from '@phosphor-icons/react';

interface OnboardingModalProps {
  open: boolean;
  digilockerMode: 'mock' | 'real';
  connecting: boolean;
  onConnect: () => void;
  onMaybeLater: () => Promise<void>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  digilockerMode,
  connecting,
  onConnect,
  onMaybeLater,
}) => {
  const [dismissing, setDismissing] = useState(false);

  if (!open) return null;

  const handleDismiss = async () => {
    setDismissing(true);
    try {
      await onMaybeLater();
    } finally {
      setDismissing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Complete your identity verification"
        className="w-full max-w-md rounded-[28px] bg-[#F7F8FC] border border-white text-slate-900 shadow-2xl p-6 space-y-5"
      >
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 flex items-center justify-center">
          <ShieldCheck size={24} weight="fill" />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Complete your identity verification
          </h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            A Verified badge means an organizer can trust your government-issued documents without
            re-checking them. Connect DigiLocker once to seal your verified documents into your
            permanent vault.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={connecting}
            onClick={onConnect}
            className="w-full h-11 rounded-full bg-slate-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Bank size={15} className="text-mint" />
            <span>{connecting ? 'Connecting…' : 'Connect with DigiLocker'}</span>
            {digilockerMode === 'mock' && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 font-mono text-[9px] uppercase">
                Demo mode
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={dismissing}
            onClick={() => void handleDismiss()}
            className="w-full h-10 rounded-full border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            {dismissing ? 'Saving…' : 'Maybe later'}
          </button>
        </div>
      </div>
    </div>
  );
};
