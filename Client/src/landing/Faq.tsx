import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import { Accordion, type AccordionItem } from '../components/Accordion';
import { useAuth } from '../context/AuthContext';

const FAQ_ITEMS: AccordionItem[] = [
  {
    id: 'what',
    question: 'What is TrustPass?',
    answer:
      'TrustPass is a zero-knowledge document readiness and pass verification platform. Candidates encrypt their documents once on their device, check readiness against an event checklist, and present a temporary PIN-protected QR pass that organizers verify in one scan.',
  },
  {
    id: 'physical',
    question: 'Do I still need physical papers?',
    answer:
      'That depends on the event—always read your call letter carefully. TrustPass ensures you never arrive with a missing document, mismatched name, or wrong photo format, and lets partner desks verify digital proofs in seconds while flagging any original certificate you must bring.',
  },
  {
    id: 'privacy',
    question: 'Who can see my documents?',
    answer:
      'Only you—and the specific event verifier you share both your QR pass and temporary PIN with. Files are encrypted with AES-256-GCM inside your browser; our servers store only ciphertext, SHA-256 hashes, Merkle roots, and audit metadata.',
  },
  {
    id: 'fake',
    question: 'Can someone upload a fake?',
    answer:
      'TrustPass clearly distinguishes Issuer Verified records (cryptographically signed by trusted issuers such as DigiLocker, CBSE, or university registrars) from Self Declared uploads (such as resumes or studio photos) so verifiers never mistake an unverified scan for an official record.',
  },
  {
    id: 'digilocker',
    question: 'Does it replace DigiLocker?',
    answer:
      'No—TrustPass works as a verification and readiness layer on top of DigiLocker and institutional repositories. You keep your official documents wherever they are issued and combine them with event-specific items like call letters, photos, and resumes into one revocable pass.',
  },
  {
    id: 'tamper',
    question: 'What if a file changes after commit?',
    answer:
      'Every pass commits the SHA-256 hash of each document into a Merkle tree signed by your device key. If even a single byte of a document is altered after commit, the Merkle proof fails and the organizer console immediately flags the file in red as altered.',
  },
  {
    id: 'offline',
    question: 'Does TrustPass work offline?',
    answer:
      'Full offline verification using cached issuer public keys and QR-embedded compact proofs is planned on our roadmap. Today, creating and encrypting vault records happens entirely on-device while live revocation checks require brief connectivity.',
  },
  {
    id: 'cost',
    question: 'How much does TrustPass cost?',
    answer:
      'TrustPass is free for students and candidates preparing for placement drives, admissions, and interviews. Institutions and large event organizers can run campus verification desks on our free tier or upgrade for high-volume multi-desk analytics.',
  },
];

/**
 * SCENE 9 — FAQ (Cream #F4F1EA, 8 accordions) + Final Giant CTA "WALK IN READY."
 */
export const Faq: React.FC = () => {
  return (
    <section
      id="faq"
      data-light-header="true"
      className="relative w-full bg-cream text-ink px-5 md:px-10 pt-24 md:pt-32 pb-20"
    >
      <div className="max-w-[1040px] mx-auto">
        <div className="mb-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-black/50">
            Frequently Asked Questions
          </p>
          <h2
            className="font-display-hero text-ink mt-3"
            style={{ fontSize: 'clamp(40px, 5.5vw, 80px)' }}
          >
            EVERYTHING BEFORE CHECK-IN.
          </h2>
        </div>

        <Accordion items={FAQ_ITEMS} />

        {/* Final CTA Block */}
        <div className="mt-24 md:mt-32 rounded-[28px] bg-ink text-white px-6 sm:px-12 py-14 md:py-20 text-center relative overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[220px] rounded-full bg-mint/15 blur-3xl pointer-events-none"
          />

          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-mint relative z-10">
            Zero plaintext · Instant verification
          </p>
          <h2
            className="font-display-hero text-white mt-4 relative z-10"
            style={{ fontSize: 'clamp(52px, 8.2vw, 134px)' }}
          >
            WALK IN READY.
          </h2>
          <p className="text-sm sm:text-base text-white/70 max-w-lg mx-auto mt-4 relative z-10">
            Set up your encrypted vault once or launch a verification desk for your next placement drive.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5 relative z-10">
            {(() => {
              const { isAuthenticated, user } = useAuth();
              const target = isAuthenticated && user
                ? (user.role === 'candidate' ? '/student' : '/organizer')
                : null;
              return (
                <>
                  <Link
                    to={target || '/register?role=student'}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-ink text-sm font-semibold hover:bg-mint transition-colors"
                  >
                    <span>{target && user?.role === 'candidate' ? 'Open Student Dashboard' : 'Register as student'}</span>
                    <ArrowRight size={16} weight="bold" />
                  </Link>
                  <Link
                    to={target || '/register?role=organizer'}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/25 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
                  >
                    <span>{target && user?.role !== 'candidate' ? 'Open Organizer Console' : 'Register as organizer'}</span>
                    <ArrowRight size={16} weight="bold" />
                  </Link>
                </>
              );
            })()}
          </div>
        </div>
      </div>
    </section>
  );
};
