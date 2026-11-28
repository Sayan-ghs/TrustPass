import React, { useEffect, useRef } from 'react';
import { ShieldCheck } from '@phosphor-icons/react';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { DocCard, type DocCardSpec } from '../components/DocCard';

const MADE_FOR_ROWS: Array<{
  num: string;
  title: string;
  description: string;
  card: DocCardSpec;
}> = [
  {
    num: '01',
    title: 'The candidate who forgot one paper',
    description:
      'Upload the drive notice once and see every missing mandatory document days before check-in opens.',
    card: {
      id: 'mf-1',
      title: 'Drive Call Letter',
      subtitle: 'Checklist',
      color: 'mustard',
      face: 'front',
      issuerVerified: true,
    },
  },
  {
    num: '02',
    title: 'A name that does not match',
    description:
      'Automatic field consistency checks flag missing middle initials or spelling drift across Aadhaar, PAN, and marksheets.',
    card: {
      id: 'mf-2',
      title: 'Class 12 Marksheet',
      subtitle: 'CBSE Repo',
      color: 'violet',
      face: 'front',
      issuerVerified: true,
    },
  },
  {
    num: '03',
    title: 'A photo that is the wrong size',
    description:
      'Validate dimensions, aspect ratio, and file weight locally so a rejected JPEG never holds up your interview slot.',
    card: {
      id: 'mf-3',
      title: 'Passport Photo',
      subtitle: '600 × 600',
      color: 'rust',
      face: 'front',
      issuerVerified: false,
    },
  },
  {
    num: '04',
    title: 'A desk with 200 bundles',
    description:
      'Verifiers replace ten-minute folder flips with one cryptographic scan and six deterministic authenticity checks.',
    card: {
      id: 'mf-4',
      title: 'Semester Transcript',
      subtitle: 'NIT Cell',
      color: 'slate',
      face: 'front',
      issuerVerified: true,
    },
  },
  {
    num: '05',
    title: 'A pass you can take back',
    description:
      'Set a 1, 6, or 12 hour expiry and revoke access instantly when the round finishes—zero plaintext stays on any server.',
    card: {
      id: 'mf-5',
      title: 'Campus Placement',
      subtitle: 'Revocable',
      color: 'sage',
      face: 'front',
      variant: 'trustpass',
      merkleShort: 'a3f9…e71c',
    },
  },
];

/**
 * SCENE 4 — STATEMENT SHEET (Cream #F4F1EA sheet sliding over Scene 3).
 * Giant serif statement with inline shield icon followed by the 5-row "Made for" showcase.
 */
export const Statement: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const rows = gsap.utils.toArray<HTMLElement>('.made-for-row');
      rows.forEach((row) => {
        const thumb = row.querySelector<HTMLElement>('.made-for-thumb');
        gsap.from(row, {
          opacity: 0,
          y: 36,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: row,
            start: 'top 86%',
            end: 'top 55%',
            scrub: 0.5,
          },
        });
        if (thumb) {
          gsap.fromTo(
            thumb,
            { y: 18, rotateZ: -3 },
            {
              y: -18,
              rotateZ: 3,
              ease: 'none',
              scrollTrigger: {
                trigger: row,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.6,
              },
            }
          );
        }
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      data-light-header="true"
      className="relative z-20 w-full bg-cream text-ink rounded-t-[36px] -mt-8 px-5 md:px-10 py-24 md:py-32 shadow-[0_-24px_60px_rgba(0,0,0,0.12)]"
    >
      <div className="max-w-[1320px] mx-auto">
        {/* Giant Serif Statement with Inline Shield */}
        <div className="max-w-5xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-black/50 mb-5">
            Why TrustPass exists
          </p>
          <h2
            className="font-display-hero text-ink"
            style={{ fontSize: 'clamp(44px, 6.8vw, 112px)' }}
          >
            IT STARTS AS ONE PAPER.{' '}
            <span className="inline-flex align-middle items-center justify-center w-[0.78em] h-[0.78em] rounded-full bg-ink text-mint mx-1 -translate-y-[0.06em]">
              <ShieldCheck weight="fill" className="w-[56%] h-[56%]" />
            </span>{' '}
            THEN COMES ONE MORE CHECK.
          </h2>
        </div>

        {/* Five "Made for" Rows */}
        <div className="mt-16 md:mt-24 divide-y divide-black/12 border-y border-black/12">
          {MADE_FOR_ROWS.map((row) => (
            <article
              key={row.num}
              className="made-for-row py-8 md:py-10 grid grid-cols-1 md:grid-cols-[minmax(0,1.25fr)_130px_minmax(0,1fr)] gap-6 md:gap-8 items-center"
            >
              {/* Left: label + title + editorial index */}
              <div className="flex items-start gap-5">
                <span className="font-mono text-xs uppercase tracking-widest text-black/45 tabular pt-1.5 shrink-0">
                  {row.num}
                </span>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-black/50">
                    Made for
                  </p>
                  <h3 className="text-2xl md:text-[30px] font-semibold leading-tight tracking-tight text-ink mt-1">
                    {row.title}
                  </h3>
                </div>
              </div>

              {/* Center: Thumbnail DocCard with subtle scrub parallax */}
              <div className="made-for-thumb w-[96px] md:w-[110px] md:mx-auto will-change-transform">
                <DocCard card={row.card} compact />
              </div>

              {/* Right: Description */}
              <p className="text-[15px] leading-relaxed text-black/70 md:text-right">
                {row.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
