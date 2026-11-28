import React, { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { Phone3D } from '../components/Phone3D';
import { VerifyScreen } from '../components/VerifyScreen';

const PILLARS = [
  {
    title: 'ONE TAP. ALL THE PROOF.',
    body: 'Commit every required ID, marksheet, and call letter into a single Merkle tree backed by your device signature.',
  },
  {
    title: 'SEE IT FIRST. FIX IT EARLY.',
    body: 'Spot missing certificates and name discrepancies days ahead instead of learning about them at the interview desk.',
  },
  {
    title: 'SHARE LESS. PROVE MORE.',
    body: 'Verifiers check cryptographic authenticity first and only decrypt files when you share your temporary pass PIN.',
  },
];

/**
 * SCENE 5 — TINY WORLD (Cream #F4F1EA, centered Phone3D overlapping giant split text).
 */
export const TinyWorld: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const leftWordRef = useRef<HTMLDivElement | null>(null);
  const rightWordRef = useRef<HTMLDivElement | null>(null);
  const phoneRef = useRef<HTMLDivElement | null>(null);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reduced) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(min-width: 768px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: '+=110%',
            pin: true,
            scrub: 0.7,
            anticipatePin: 1,
          },
        });

        if (leftWordRef.current) {
          tl.fromTo(leftWordRef.current, { x: -70 }, { x: 24, ease: 'none' }, 0);
        }
        if (rightWordRef.current) {
          tl.fromTo(rightWordRef.current, { x: 70 }, { x: -24, ease: 'none' }, 0);
        }
        if (phoneRef.current) {
          tl.fromTo(
            phoneRef.current,
            { scale: 0.92, y: 24 },
            { scale: 1.03, y: -10, ease: 'none' },
            0
          );
        }
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reduced]);

  return (
    <section
      ref={sectionRef}
      data-light-header="true"
      className="relative min-h-screen w-full bg-cream text-ink overflow-hidden flex flex-col justify-between px-5 md:px-10 py-20 md:py-24"
    >
      {/* Top label */}
      <div className="max-w-[1320px] w-full mx-auto flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-black/50">
        <span>Instant desk clearance</span>
        <span>Chapter 03</span>
      </div>

      {/* Giant Split Text Behind Centered Overlapping Phone */}
      <div className="relative max-w-[1380px] w-full mx-auto my-auto py-8 flex flex-col md:flex-row items-center justify-center">
        <div
          ref={leftWordRef}
          className="font-display-hero text-ink text-center md:text-right md:flex-1 md:pr-6 z-10 will-change-transform"
          style={{ fontSize: 'clamp(48px, 7.6vw, 132px)' }}
        >
          ONE SCAN.
        </div>

        <div
          ref={phoneRef}
          className="relative z-20 my-6 md:my-0 md:-mx-6 shrink-0 will-change-transform"
        >
          <Phone3D
            variant="graphite"
            width={238}
            idleSway={!reduced}
            interactiveTilt={!reduced}
          >
            <VerifyScreen />
          </Phone3D>
        </div>

        <div
          ref={rightWordRef}
          className="font-display-hero text-ink text-center md:text-left md:flex-1 md:pl-6 z-10 will-change-transform"
          style={{ fontSize: 'clamp(48px, 7.6vw, 132px)' }}
        >
          NO REJECTIONS.
        </div>
      </div>

      {/* Three Concise Bottom Columns */}
      <div className="max-w-[1220px] w-full mx-auto pt-8 border-t border-black/12 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-10">
        {PILLARS.map((p) => (
          <div key={p.title}>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] font-semibold text-ink">
              {p.title}
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-black/70">
              {p.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
