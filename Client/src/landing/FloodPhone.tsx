import React, { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { BlobFlood } from '../components/BlobFlood';
import { Phone3D } from '../components/Phone3D';
import { PassScreen } from '../components/PassScreen';
import { DocCard, type DocCardSpec } from '../components/DocCard';

const SEED_CARD: DocCardSpec = {
  id: 'flood-seed',
  title: 'Campus Placement Drive',
  subtitle: '9 of 9 documents ready',
  color: 'graphite',
  face: 'front',
  variant: 'trustpass',
  merkleShort: 'a3f9…e71c',
};

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * SCENE 3 — FLOOD + PHONE (Scrubbed 200vh, Black -> Mint Paper #C9F7DF).
 * Organic SVG blob mask expands from the single card until the entire viewport floods
 * to #C9F7DF, giant ticking countdown appears behind, and Phone3D rises at center.
 */
export const FloodPhone: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const blobRef = useRef<HTMLDivElement | null>(null);
  const seedCardRef = useRef<HTMLDivElement | null>(null);
  const phoneWrapRef = useRef<HTMLDivElement | null>(null);
  const [countdown, setCountdown] = useState(5 * 3600 + 59 * 60 + 41);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 5 * 3600 + 59 * 60 + 41));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reduced) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      const build = (endVal: string) => {
        if (blobRef.current) gsap.set(blobRef.current, { scale: 0.08 });
        if (phoneWrapRef.current) gsap.set(phoneWrapRef.current, { y: 120, opacity: 0, scale: 0.88 });
        gsap.set('.flood-copy', { opacity: 0, y: 24 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: endVal,
            pin: true,
            scrub: 0.75,
            anticipatePin: 1,
          },
        });

        // 1. Expand organic blob mask to flood the entire viewport in #C9F7DF
        if (blobRef.current) {
          tl.to(
            blobRef.current,
            {
              scale: 6.8,
              duration: 0.55,
              ease: 'none',
            },
            0
          );
        }

        // 2. Shrink seed card directly into the phone screen slot
        if (seedCardRef.current) {
          tl.to(
            seedCardRef.current,
            {
              scale: 0.42,
              opacity: 0,
              duration: 0.4,
              ease: 'none',
            },
            0.18
          );
        }

        // 3. Rise Phone3D holding PassScreen at center
        if (phoneWrapRef.current) {
          tl.to(
            phoneWrapRef.current,
            {
              y: 0,
              opacity: 1,
              scale: 1,
              duration: 0.5,
              ease: 'none',
            },
            0.25
          );
        }

        // 4. Reveal editorial headlines and bottom captions
        tl.to(
          '.flood-copy',
          {
            opacity: 1,
            y: 0,
            stagger: 0.08,
            duration: 0.35,
            ease: 'none',
          },
          0.42
        );
      };

      mm.add('(min-width: 768px)', () => build('+=200%'));
      mm.add('(max-width: 767px)', () => build('+=120%'));
    }, sectionRef);

    return () => ctx.revert();
  }, [reduced]);

  return (
    <section
      ref={sectionRef}
      data-light-header="true"
      className="relative min-h-screen w-full bg-ink text-ink overflow-hidden flex flex-col justify-between px-5 md:px-10 pt-24 pb-16"
    >
      {/* Organic SVG Mint Paper Flood Mask */}
      <BlobFlood blobRef={blobRef} reducedMotion={reduced} />

      {/* Giant Ticking Mint Countdown Backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden z-[2]"
      >
        <span
          className="font-hud font-bold tracking-tight tabular leading-none"
          style={{
            fontSize: 'clamp(76px, 19vw, 290px)',
            color: 'rgba(130, 206, 168, 0.55)',
          }}
        >
          {formatClock(countdown)}
        </span>
      </div>

      {/* Top Labels */}
      <div className="flood-copy relative z-20 max-w-[1380px] w-full mx-auto flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-ink/70">
        <span>The pass</span>
        <span>Chapter 02</span>
      </div>

      {/* Center Headline + Seed Card -> Phone3D */}
      <div className="relative z-20 max-w-[1380px] w-full mx-auto my-auto flex flex-col items-center text-center py-4">
        <h2
          className="flood-copy font-display-hero text-ink mb-6"
          style={{ fontSize: 'clamp(44px, 6.8vw, 112px)' }}
        >
          PASS ACTIVE. SIX HOURS.
        </h2>

        <div className="relative flex items-center justify-center min-h-[430px] sm:min-h-[490px]">
          {!reduced && (
            <div
              ref={seedCardRef}
              className="absolute z-10 w-[210px] pointer-events-none will-change-transform"
            >
              <DocCard card={SEED_CARD} />
            </div>
          )}

          <div ref={phoneWrapRef} className="relative z-20 will-change-transform">
            <Phone3D
              variant="graphite"
              screenTheme="light"
              width={236}
              idleSway={!reduced}
              interactiveTilt={!reduced}
            >
              <PassScreen theme="light" initialSeconds={countdown} />
            </Phone3D>
          </div>
        </div>
      </div>

      {/* Bottom Split Copy */}
      <div className="flood-copy relative z-20 max-w-[1380px] w-full mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
        <p className="font-sans text-lg md:text-xl font-semibold text-ink tracking-tight">
          Nine documents. Six checks. One QR.
        </p>
        <p className="text-sm leading-relaxed text-ink/75 md:text-right max-w-md md:ml-auto">
          Every pass expires automatically after your chosen window, stays locked behind your personal PIN, and can be revoked in one tap the moment you leave the desk.
        </p>
      </div>
    </section>
  );
};
