import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from '@phosphor-icons/react';
import { DocCard, type DocCardSpec } from '../components/DocCard';
import { useAuth } from '../context/AuthContext';

const PROOF_CARDS: Array<{
  title: string;
  body: string;
  stat: string;
  to: string;
  cards: [DocCardSpec, DocCardSpec];
}> = [
  {
    title: 'Know what is missing.',
    body: 'Upload an event notice and see every missing paper highlighted before you leave home.',
    stat: '9 DOCUMENTS IN ONE PASS',
    to: '/register?role=student',
    cards: [
      { id: 'fc-1a', title: 'Aadhaar', color: 'slate', face: 'back' },
      {
        id: 'fc-1b',
        title: 'Drive Call Letter',
        subtitle: '9 Required',
        color: 'mustard',
        face: 'front',
        issuerVerified: true,
      },
    ],
  },
  {
    title: 'Catch every mismatch.',
    body: 'Compare names, dates, and photo dimensions across every record in your encrypted vault.',
    stat: '6 AUTOMATED CHECKS',
    to: '/register?role=student',
    cards: [
      { id: 'fc-2a', title: 'Class 10', color: 'sage', face: 'back' },
      {
        id: 'fc-2b',
        title: 'Class 12 Marksheet',
        subtitle: 'Field Audit',
        color: 'violet',
        face: 'front',
        issuerVerified: true,
      },
    ],
  },
  {
    title: 'Share only what is needed.',
    body: 'Wrap each pass in a temporary PIN with a 1, 6, or 12 hour expiry that you can revoke anytime.',
    stat: '6 H PASS EXPIRY',
    to: '/register?role=student',
    cards: [
      { id: 'fc-3a', title: 'PAN Card', color: 'teal', face: 'back' },
      {
        id: 'fc-3b',
        title: 'Campus Drive',
        subtitle: 'PIN Locked',
        color: 'graphite',
        face: 'front',
        variant: 'trustpass',
      },
    ],
  },
  {
    title: 'Prove nothing changed.',
    body: 'Only ciphertext and Merkle roots touch the wire—any post-commit edit breaks the proof immediately.',
    stat: '0 PLAINTEXT ON SERVER',
    to: '/register?role=organizer',
    cards: [
      { id: 'fc-4a', title: 'Transcript', color: 'rose', face: 'back' },
      {
        id: 'fc-4b',
        title: 'PAN Card',
        subtitle: 'Merkle Leaf',
        color: 'teal',
        face: 'front',
        issuerVerified: true,
      },
    ],
  },
];

/**
 * SCENE 7 — FOUR CARDS (Dark #000 with tall violet-to-black gradient proof cards).
 */
export const FourCards: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const dashboardTarget = user?.role === 'candidate' ? '/student' : '/organizer';
  return (
    <section className="relative w-full bg-ink text-white px-5 md:px-10 py-24 md:py-32">
      <div className="max-w-[1360px] mx-auto">
        <div className="max-w-3xl mb-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-mint mb-3">
            Cryptographic Guarantees
          </p>
          <h2
            className="font-display text-white leading-[0.95] tracking-tight"
            style={{ fontSize: 'clamp(42px, 6vw, 88px)' }}
          >
            Every document. A little <em className="italic text-mint">proof.</em>
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PROOF_CARDS.map((item) => (
            <article
              key={item.title}
              className="group rounded-[22px] border border-white/12 p-6 flex flex-col justify-between min-h-[430px] relative overflow-hidden transition-transform duration-300 hover:-translate-y-1"
              style={{
                background:
                  'linear-gradient(175deg, rgba(122, 92, 168, 0.34) 0%, rgba(28, 22, 42, 0.55) 42%, #09090B 100%)',
              }}
            >
              {/* Card Stack Illustration */}
              <div className="relative h-48 flex items-center justify-center mb-6">
                <div className="w-[104px] -rotate-12 -translate-x-5 translate-y-2 transition-transform duration-300 group-hover:-rotate-[16deg] group-hover:-translate-x-7">
                  <DocCard card={item.cards[0]} compact />
                </div>
                <div className="w-[114px] rotate-6 translate-x-5 -translate-y-1 absolute transition-transform duration-300 group-hover:rotate-10 group-hover:translate-x-7">
                  <DocCard card={item.cards[1]} compact />
                </div>
              </div>

              {/* Copy */}
              <div>
                <h3 className="text-xl font-semibold text-white tracking-tight">
                  {item.title}
                </h3>
                <p className="text-sm text-white/65 leading-relaxed mt-2">
                  {item.body}
                </p>
              </div>

              {/* Stat Footer & Arrow Link */}
              <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-mint tabular">
                  {item.stat}
                </span>
                <Link
                  to={isAuthenticated && user ? dashboardTarget : item.to}
                  aria-label={`Learn more about ${item.title}`}
                  className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-white/80 group-hover:bg-white group-hover:text-ink transition-colors shrink-0"
                >
                  <ArrowUpRight size={15} weight="bold" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
