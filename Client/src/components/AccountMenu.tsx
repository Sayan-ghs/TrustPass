import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CaretDown, ArrowsLeftRight, SignOut, UserCircle, FolderOpen, PaperPlaneTilt } from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

interface AccountMenuProps {
  variant?: 'dark' | 'light';
  inverted?: boolean;
}

function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Shared logged-in account avatar + name menu reading directly from AuthContext.
 * Provides Profile summary, Open vault / Open console, Switch account, and Sign out.
 */
export const AccountMenu: React.FC<AccountMenuProps> = ({
  variant = 'dark',
  inverted = false,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [tgCode, setTgCode] = useState<{ code: string; botUsername: string } | null>(null);
  const [tgError, setTgError] = useState<string | null>(null);
  const [tgLoading, setTgLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowProfile(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setShowProfile(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const isLight = variant === 'light' || inverted;
  const displayName = user.name?.trim() || user.email || 'Account';
  const initials = getInitials(user.name, user.email);
  const isCandidate = user.role === 'candidate';
  const dashboardPath = isCandidate ? '/vault' : '/organizer';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          isLight
            ? 'bg-white/75 border-slate-900/12 text-slate-900 hover:bg-white shadow-sm'
            : 'bg-white/10 border-white/15 text-white hover:bg-white/16'
        }`}
      >
        <span
          className={`w-7 h-7 rounded-full flex items-center justify-center font-semibold text-[11px] shrink-0 ${
            isCandidate ? 'bg-mint text-ink' : 'bg-amber text-ink'
          }`}
        >
          {initials}
        </span>
        <span className="max-w-[120px] truncate">{displayName}</span>
        <CaretDown size={13} className="opacity-70 shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#111215] border border-white/15 text-white shadow-2xl p-2 z-50 space-y-1"
        >
          <div className="px-3 py-2 border-b border-white/10">
            <p className="text-xs font-semibold text-white truncate">{displayName}</p>
            <p className="text-[11px] text-mute truncate">{user.email}</p>
            <span className="inline-block mt-1 font-mono text-[10px] uppercase tracking-wider text-mint">
              {isCandidate ? 'Student' : 'Event organizer'}
            </span>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => setShowProfile((v) => !v)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:bg-white/10 cursor-pointer text-left"
          >
            <UserCircle size={15} />
            <span>Profile</span>
          </button>

          {showProfile && (
            <div className="mx-2 px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] text-white/75 space-y-0.5">
              <p>Name: {displayName}</p>
              {user.phone && <p>Phone: {user.phone}</p>}
              <p>Role: {isCandidate ? 'Student' : 'Organizer'}</p>
            </div>
          )}

          <Link
            to={dashboardPath}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:bg-white/10"
          >
            <FolderOpen size={15} />
            <span>{isCandidate ? 'Open vault' : 'Open console'}</span>
          </Link>

          {isCandidate && (
            <div className="space-y-1">
              <button
                type="button"
                role="menuitem"
                disabled={tgLoading}
                onClick={async () => {
                  setTgLoading(true);
                  setTgError(null);
                  try {
                    const res = await api.createTelegramLinkCode();
                    if (res.success && res.data) {
                      setTgCode({ code: res.data.code, botUsername: res.data.botUsername });
                    } else {
                      setTgError(res.error || 'Unable to generate link code');
                    }
                  } catch (err) {
                    setTgError(err instanceof Error ? err.message : 'Unable to generate link code');
                  } finally {
                    setTgLoading(false);
                  }
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:bg-white/10 cursor-pointer text-left disabled:opacity-50"
              >
                <PaperPlaneTilt size={15} />
                <span>{tgLoading ? 'Generating code...' : 'Link Telegram'}</span>
              </button>
              {tgCode && (
                <div className="mx-2 px-2.5 py-2 rounded-xl bg-mint/10 border border-mint/25 text-[11px] text-white/90">
                  <p className="font-mono text-mint">Send /link {tgCode.code} to @{tgCode.botUsername}</p>
                  <p className="text-[10px] text-mute mt-0.5">Expires in 10 minutes</p>
                </div>
              )}
              {tgError && (
                <p className="mx-2 px-2.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-300">
                  {tgError}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
              navigate('/signin');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:bg-white/10 cursor-pointer text-left"
          >
            <ArrowsLeftRight size={15} />
            <span>Switch account</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
              navigate('/');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-400 hover:bg-rose-500/15 cursor-pointer text-left"
          >
            <SignOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
};
