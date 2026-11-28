import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Student,
  QrCode,
  ShieldCheck,
  ArrowRight,
  Key,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

interface DemoRoleModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Quick role picker modal launched from the persistent "Try the demo" CTA.
 * Enables instant one-click entry into preloaded Student or Organizer workspaces
 * with live cross-tab Web Crypto pass verification.
 */
export const DemoRoleModal: React.FC<DemoRoleModalProps> = ({ open, onClose }) => {
  const { quickDemoLogin, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const enterAs = async (role: 'student' | 'organizer') => {
    await quickDemoLogin(role);
    toast.success(
      role === 'student'
        ? 'Entered Student Vault as Aarav Sharma'
        : 'Entered Organizer Console as Meera Krishnan'
    );
    onClose();
    navigate(role === 'student' ? '/student' : '/organizer');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[24px] bg-ink2 border border-white/15 p-6 md:p-7 text-white shadow-[0_32px_80px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-mint">
              <ShieldCheck size={14} weight="fill" />
              <span>Interactive Demo</span>
            </div>
            <h2
              id="demo-modal-title"
              className="font-display text-4xl uppercase tracking-tight text-white mt-1.5"
            >
              Choose a workspace
            </h2>
            <p className="text-sm text-mute mt-1">
              Passes generated in the Student Vault sync live to the Organizer Console with real Web Crypto PIN encryption.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo modal"
            className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-6">
          <button
            type="button"
            disabled={loading}
            onClick={() => enterAs('student')}
            className="text-left p-4 rounded-[18px] bg-white/[0.04] border border-white/12 hover:border-mint/60 hover:bg-white/[0.08] transition-all group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-[12px] bg-paper text-ink flex items-center justify-center">
              <Student size={20} weight="fill" />
            </div>
            <h3 className="text-base font-semibold text-white mt-3.5 flex items-center justify-between">
              <span>Student App</span>
              <ArrowRight
                size={16}
                className="text-mint transition-transform group-hover:translate-x-1"
              />
            </h3>
            <p className="text-xs text-mute mt-1 leading-relaxed">
              8 encrypted docs preloaded, readiness score, mismatch alerts, upload & QR pass generator.
            </p>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => enterAs('organizer')}
            className="text-left p-4 rounded-[18px] bg-white/[0.04] border border-white/12 hover:border-amber/60 hover:bg-white/[0.08] transition-all group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-[12px] bg-amber/20 text-amber border border-amber/30 flex items-center justify-center">
              <QrCode size={20} weight="fill" />
            </div>
            <h3 className="text-base font-semibold text-white mt-3.5 flex items-center justify-between">
              <span>Organizer Console</span>
              <ArrowRight
                size={16}
                className="text-amber transition-transform group-hover:translate-x-1"
              />
            </h3>
            <p className="text-xs text-mute mt-1 leading-relaxed">
              Scan pass <span className="font-mono text-white">842916</span> (PIN <span className="font-mono text-white">2468</span>), run 6 checks, inspect live check-ins.
            </p>
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-mute">
            <Key size={13} className="text-mint" />
            OTP Demo Code: 123456
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/signin');
            }}
            className="text-xs font-medium text-white/80 hover:text-mint underline underline-offset-4 cursor-pointer"
          >
            Try full OTP Sign in instead
          </button>
        </div>
      </div>
    </div>
  );
};
