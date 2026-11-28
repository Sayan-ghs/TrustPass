import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, List, X, ArrowUpRight } from '@phosphor-icons/react';
import { useRole } from '../context/RoleContext';
import { useAuth } from '../context/AuthContext';
import { RoleSwitch } from './RoleSwitch';

interface HeaderProps {
  scrolledPastHero: boolean;
  inverted: boolean;
  onNavigateSection: (sectionId: string) => void;
}

const NAV_LINKS = [
  { label: 'How it works', id: 'how-it-works' },
  { label: 'For students', id: 'two-sides', role: 'student' as const },
  { label: 'For organizers', id: 'two-sides', role: 'organizer' as const },
  { label: 'FAQ', id: 'faq' },
];

/**
 * Landing page header matching the TrustPass specification:
 * - Transparent top bar with logo mark + "TrustPass"
 * - Tiny centered two-line caption at top; morphs into floating blurred nav pill after hero
 * - Right side: Student | Organizer role switch, Sign in link, filled white Register pill
 * - Auto-inverts ink to black on paper (#C9F7DF) and cream (#F4F1EA) chapters
 */
export const Header: React.FC<HeaderProps> = ({
  scrolledPastHero,
  inverted,
  onNavigateSection,
}) => {
  const { role, setRole } = useRole();
  const { isAuthenticated, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleNavClick = (item: (typeof NAV_LINKS)[number]) => {
    if (item.role) {
      setRole(item.role);
    }
    onNavigateSection(item.id);
    setMobileOpen(false);
  };

  const dashboardPath = user?.role === 'candidate' ? '/student' : '/organizer';

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
          inverted ? 'text-ink' : 'text-white'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-8 h-20 flex items-center justify-between gap-4">
          {/* Top-left Brand Mark */}
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <span
              className={`w-8 h-8 rounded-[10px] flex items-center justify-center transition-colors ${
                inverted
                  ? 'bg-ink text-mint'
                  : 'bg-white/12 text-mint border border-white/15'
              }`}
            >
              <ShieldCheck size={18} weight="fill" />
            </span>
            <span className="font-sans font-semibold text-[16px] tracking-tight">
              TrustPass
            </span>
          </Link>

          {/* Center Slot: Two-line caption in hero OR floating blurred nav pill once scrolled */}
          <div className="hidden lg:flex items-center justify-center flex-1 pointer-events-none">
            {!scrolledPastHero ? (
              <div className="text-center leading-tight pointer-events-auto">
                <p
                  className={`font-mono text-[10px] uppercase tracking-[0.22em] ${
                    inverted ? 'text-ink/75' : 'text-white/75'
                  }`}
                >
                  TrustPass
                </p>
                <p
                  className={`text-[12px] mt-0.5 ${
                    inverted ? 'text-ink/65' : 'text-white/60'
                  }`}
                >
                  One pass for every document
                </p>
              </div>
            ) : (
              <nav
                aria-label="Primary sections"
                className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-full backdrop-blur-xl border transition-all duration-300 ${
                  inverted
                    ? 'bg-black/8 border-black/15 text-ink shadow-sm'
                    : 'bg-white/10 border-white/15 text-white shadow-[0_12px_32px_rgba(0,0,0,0.28)]'
                }`}
              >
                {NAV_LINKS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      inverted
                        ? 'text-ink/80 hover:text-ink hover:bg-black/8'
                        : 'text-white/85 hover:text-white hover:bg-white/12'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            )}
          </div>

          {/* Right Side: Role Switch + Sign in + Register */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <RoleSwitch value={role} onChange={setRole} inverted={inverted} />

            {isAuthenticated ? (
              <Link
                to={dashboardPath}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  inverted
                    ? 'bg-ink text-white hover:bg-ink/85'
                    : 'bg-white text-ink hover:bg-white/90'
                }`}
              >
                <span>Open {user?.role === 'candidate' ? 'Vault' : 'Console'}</span>
                <ArrowUpRight size={14} weight="bold" />
              </Link>
            ) : (
              <>
                <Link
                  to="/signin"
                  className={`px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-opacity hover:opacity-75 ${
                    inverted ? 'text-ink' : 'text-white'
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  to={`/register?role=${role}`}
                  className={`px-4 py-2 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    inverted
                      ? 'bg-ink text-white hover:bg-ink/85'
                      : 'bg-white text-ink hover:bg-white/90'
                  }`}
                >
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className={`md:hidden w-11 h-11 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
              inverted
                ? 'border-black/15 bg-black/5 text-ink'
                : 'border-white/15 bg-white/10 text-white backdrop-blur-md'
            }`}
          >
            {mobileOpen ? <X size={20} /> : <List size={20} />}
          </button>
        </div>
      </header>

      {/* Mobile Fullscreen Menu */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 z-50 bg-ink/98 backdrop-blur-2xl text-white flex flex-col justify-between p-6 md:hidden"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-semibold text-base">
              <ShieldCheck size={20} weight="fill" className="text-mint" />
              TrustPass
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="w-11 h-11 rounded-full border border-white/15 flex items-center justify-center cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="flex flex-col gap-4 my-auto">
            {NAV_LINKS.map((item, idx) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item)}
                style={{ transitionDelay: `${idx * 45}ms` }}
                className="text-left font-display text-5xl uppercase tracking-tight text-white/90 hover:text-mint transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="space-y-4 pt-6 border-t border-white/10">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
                Viewing as
              </span>
              <RoleSwitch value={role} onChange={setRole} size="md" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/signin"
                onClick={() => setMobileOpen(false)}
                className="h-12 rounded-full border border-white/20 flex items-center justify-center text-sm font-medium text-white"
              >
                Sign in
              </Link>
              <Link
                to={`/register?role=${role}`}
                onClick={() => setMobileOpen(false)}
                className="h-12 rounded-full bg-white text-ink flex items-center justify-center text-sm font-semibold"
              >
                Register
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
