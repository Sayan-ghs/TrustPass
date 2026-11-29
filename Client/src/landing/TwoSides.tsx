import React from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle,
  LockSimple,
  Warning,
  QrCode,
  CalendarPlus,
  Scan,
  Broadcast,
  ArrowRight,
} from '@phosphor-icons/react';
import { useRole } from '../context/RoleContext';
import { useAuth } from '../context/AuthContext';

const STUDENT_STEPS = [
  {
    num: '01',
    title: 'Add documents once',
    body: 'Drop your Aadhaar, PAN, marksheets, and passport photo. Every file is hashed and AES-256 encrypted right inside your browser.',
    snippet: (
      <div className="rounded-[14px] bg-white/[0.05] border border-white/10 p-3.5 space-y-2">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-mint">
          <span className="inline-flex items-center gap-1.5">
            <LockSimple size={13} weight="fill" /> Vault Sealed
          </span>
          <span>SHA-256</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <motion.div
            className="h-full bg-mint"
            initial={{ width: '25%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 1.4, repeat: Infinity, repeatType: 'reverse' }}
          />
        </div>
        <p className="text-xs text-white/75">8 encrypted files · 0 plaintext uploaded</p>
      </div>
    ),
  },
  {
    num: '02',
    title: 'Fix the red items',
    body: 'Upload the event notice to compare your vault against every mandatory requirement and catch name or photo mismatches early.',
    snippet: (
      <div className="rounded-[14px] bg-white/[0.05] border border-white/10 p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 text-rose">
            <Warning size={14} weight="fill" /> Class 12 Middle Initial
          </span>
          <span className="font-mono text-[10px] uppercase text-rose">Alert</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 text-mint">
            <CheckCircle size={14} weight="fill" /> Aadhaar &amp; PAN Match
          </span>
          <span className="font-mono text-[10px] uppercase text-mint">Ready</span>
        </div>
      </div>
    ),
  },
  {
    num: '03',
    title: 'Show the QR',
    body: 'Choose a 1, 6, or 12 hour expiry, protect it with a PIN, show one QR at the desk, and revoke the pass whenever you want.',
    snippet: (
      <div className="rounded-[14px] bg-white/[0.05] border border-mint/25 p-3.5 flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-mint">
            Pass Active · 05:59:12
          </p>
          <p className="font-mono text-base font-bold text-white tracking-widest mt-0.5 tabular">
            842 916
          </p>
        </div>
        <QrCode size={34} className="text-mint shrink-0" />
      </div>
    ),
  },
];

const ORGANIZER_STEPS = [
  {
    num: '01',
    title: 'Create the event',
    body: 'Build your required document list in seconds or upload an existing call letter PDF to extract every mandatory requirement automatically.',
    snippet: (
      <div className="rounded-[14px] bg-white/[0.05] border border-white/10 p-3.5 space-y-2">
        <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-amber">
          <CalendarPlus size={14} /> Campus Placement Drive
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['Aadhaar', 'PAN', 'Class 10', 'Class 12', 'Transcript'].map((tag) => (
            <span
              key={tag}
              className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/8 text-white/80"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    num: '02',
    title: 'Scan passes',
    body: 'Scan a candidate QR or enter their 6-digit code and PIN to run all six cryptographic checks and inspect decrypted records on the spot.',
    snippet: (
      <div className="rounded-[14px] bg-white/[0.05] border border-amber/30 p-3.5 space-y-1.5 font-mono text-[10px] uppercase tracking-wider">
        <div className="flex items-center justify-between text-mint">
          <span className="inline-flex items-center gap-1.5">
            <Scan size={13} /> Signature &amp; Merkle
          </span>
          <span>PASS ✓</span>
        </div>
        <div className="flex items-center justify-between text-mint">
          <span>Issuer Keys &amp; TTL</span>
          <span>PASS ✓</span>
        </div>
      </div>
    ),
  },
  {
    num: '03',
    title: 'Approve with a live board',
    body: 'Approve, flag, or reject candidates with one click while watching live check-in counters and a complete cryptographic audit log.',
    snippet: (
      <div className="rounded-[14px] bg-white/[0.05] border border-white/10 p-3.5 flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-mint">
            <Broadcast size={13} /> Live Desk Feed
          </span>
          <div className="font-hud text-2xl text-white mt-0.5 tabular">48 CLEARED</div>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-amber">
          02 FLAGGED
        </span>
      </div>
    ),
  },
];

/**
 * SCENE 8 — TWO SIDES, ONE PASS.
 * Tabs synchronized directly with the landing Header RoleSwitch via RoleContext.
 */
export const TwoSides: React.FC = () => {
  const { role, setRole } = useRole();
  const steps = role === 'student' ? STUDENT_STEPS : ORGANIZER_STEPS;

  return (
    <section
      id="two-sides"
      className="relative w-full bg-ink2 text-white border-t border-white/10 px-5 md:px-10 py-24 md:py-32"
    >
      <div className="max-w-[1320px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-mint">
              Two sides, one pass
            </p>
            <h2
              className="font-display-hero text-white mt-3"
              style={{ fontSize: 'clamp(40px, 5.5vw, 84px)' }}
            >
              BUILT FOR BOTH SIDES OF THE DESK.
            </h2>
          </div>

          {/* Role-Bound Tab Switcher */}
          <div
            role="tablist"
            aria-label="Workflow perspective"
            className="inline-flex p-1.5 rounded-full bg-white/[0.06] border border-white/12 self-start md:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'student'}
              onClick={() => setRole('student')}
              className={`px-5 py-2.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                role === 'student'
                  ? 'bg-white text-ink'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              For students
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'organizer'}
              onClick={() => setRole('organizer')}
              className={`px-5 py-2.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                role === 'organizer'
                  ? 'bg-amber text-ink'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              For event organizers
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={role}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {steps.map((step) => (
              <div
                key={step.num}
                className="rounded-[20px] bg-white/[0.03] border border-white/10 p-6 flex flex-col justify-between gap-6"
              >
                <div>
                  <span
                    className={`font-mono text-xs uppercase tracking-widest tabular ${
                      role === 'student' ? 'text-mint' : 'text-amber'
                    }`}
                  >
                    {step.num}
                  </span>
                  <h3 className="text-xl font-semibold text-white mt-2">
                    {step.title}
                  </h3>
                  <p className="text-sm text-white/65 leading-relaxed mt-2">
                    {step.body}
                  </p>
                </div>

                {step.snippet}
              </div>
            ))}
          </motion.div>
        </AnimatePresence>

        <div className="mt-10 flex justify-center md:justify-start">
          {(() => {
            const { isAuthenticated, user } = useAuth();
            const target = isAuthenticated && user
              ? (user.role === 'candidate' ? '/student' : '/organizer')
              : `/register?role=${role}`;
            return (
              <Link
                to={target}
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold transition-colors ${
                  role === 'student'
                    ? 'bg-mint text-ink hover:bg-mint/90'
                    : 'bg-amber text-ink hover:bg-amber/90'
                }`}
              >
                <span>
                  {role === 'student' ? 'Start your Student Vault' : 'Launch Organizer Console'}
                </span>
                <ArrowRight size={16} weight="bold" />
              </Link>
            );
          })()}
        </div>
      </div>
    </section>
  );
};
