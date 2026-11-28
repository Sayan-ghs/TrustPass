import React, { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { DocCard, type DocCardSpec } from '../components/DocCard';

const CONVERGE_CARDS: Array<{
  card: DocCardSpec;
  startX: number;
  startY: number;
  startRotZ: number;
  depth: number;
}> = [
  {
    card: {
      id: 'cv-1',
      title: 'Aadhaar Card',
      subtitle: 'UIDAI',
      color: 'slate',
      face: 'front',
      issuerVerified: true,
    },
    startX: -260,
    startY: -220,
    startRotZ: -28,
    depth: 1,
  },
  {
    card: {
      id: 'cv-2',
      title: 'PAN Card',
      subtitle: 'ITD',
      color: 'teal',
      face: 'front',
      issuerVerified: true,
    },
    startX: 240,
    startY: -210,
    startRotZ: 24,
    depth: 2,
  },
  {
    card: {
      id: 'cv-3',
      title: 'Class 10 Marksheet',
      subtitle: 'CBSE',
      color: 'sage',
      face: 'front',
      issuerVerified: true,
    },
    startX: -290,
    startY: 160,
    startRotZ: 32,
    depth: 3,
  },
  {
    card: {
      id: 'cv-4',
      title: 'Class 12 Marksheet',
      subtitle: 'CBSE',
      color: 'violet',
      face: 'front',
      issuerVerified: true,
    },
    startX: 260,
    startY: 190,
    startRotZ: -22,
    depth: 4,
  },
  {
    card: {
      id: 'cv-5',
      title: 'Passport Photo',
      subtitle: '600x600',
      color: 'rust',
      face: 'front',
      issuerVerified: false,
    },
    startX: -120,
    startY: -260,
    startRotZ: 18,
    depth: 5,
  },
  {
    card: {
      id: 'cv-6',
      title: 'Drive Call Letter',
      subtitle: 'Placement',
      color: 'mustard',
      face: 'front',
      issuerVerified: true,
    },
    startX: 160,
    startY: 250,
    startRotZ: -16,
    depth: 6,
  },
];

const MASTER_CARD: DocCardSpec = {
  id: 'cv-master',
  title: 'Campus Placement Drive',
  subtitle: '9 of 9 documents ready',
  color: 'graphite',
  face: 'front',
  variant: 'trustpass',
  merkleShort: 'a3f9…e71c',
};

const EDITORIAL_LINES = [
  { text: 'ONE MISSING PAPER.', indent: 'md:pl-0' },
  { text: 'ONE LOST CHANCE.', indent: 'md:pl-12' },
  { text: 'ONE SCAN FIXES IT.', indent: 'md:pl-4' },
  { text: 'IN YOUR POCKET.', indent: 'md:pl-20' },
];

/**
 * SCENE 2 — CONVERGE (Black, scrubbed 150vh).
 * Cards spiral to center-left, straighten, flip from back to front, and stack into
 * the single master TrustPass card while four staggered serif lines reveal on the right.
 */
export const Converge: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.converge-card');
      const lines = gsap.utils.toArray<HTMLElement>('.converge-line');
      const master = section.querySelector<HTMLElement>('.converge-master');
      const copy = section.querySelector<HTMLElement>('.converge-copy');

      const mm = gsap.matchMedia();

      const buildTimeline = (endVal: string) => {
        // Initial scattered positions with back face showing (rotateY: 180)
        cards.forEach((el, idx) => {
          const cfg = CONVERGE_CARDS[idx];
          gsap.set(el, {
            x: cfg.startX,
            y: cfg.startY,
            rotateZ: cfg.startRotZ,
            rotateY: 180,
            opacity: 0.75,
            scale: 0.85,
          });
        });
        if (master) gsap.set(master, { opacity: 0, scale: 0.88, rotateY: -90 });
        gsap.set(lines, { opacity: 0, y: 42 });
        if (copy) gsap.set(copy, { opacity: 0, y: 20 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: endVal,
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
          },
        });

        // Spiral cards into center stack and flip to front
        tl.to(
          cards,
          {
            x: 0,
            y: (i: number) => -i * 2,
            rotateZ: 0,
            rotateY: 0,
            opacity: 1,
            scale: 1,
            stagger: 0.08,
            duration: 0.55,
            ease: 'none',
          },
          0
        );

        // Reveal master TrustPass card over the aligned stack
        if (master) {
          tl.to(
            master,
            {
              opacity: 1,
              scale: 1,
              rotateY: 0,
              duration: 0.35,
              ease: 'none',
            },
            0.48
          );
        }

        // Reveal right-side editorial serif lines sequentially
        tl.to(
          lines,
          {
            opacity: 1,
            y: 0,
            stagger: 0.12,
            duration: 0.45,
            ease: 'none',
          },
          0.18
        );

        if (copy) {
          tl.to(
            copy,
            {
              opacity: 1,
              y: 0,
              duration: 0.28,
              ease: 'none',
            },
            0.72
          );
        }
      };

      mm.add('(min-width: 768px)', () => buildTimeline('+=150%'));
      mm.add('(max-width: 767px)', () => buildTimeline('+=90%'));
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="relative min-h-screen w-full bg-ink text-white overflow-hidden flex flex-col justify-between px-5 md:px-10 py-20"
    >
      {/* Top Chapter Row */}
      <div className="max-w-[1380px] w-full mx-auto flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-white/55">
        <span>The problem</span>
        <span>Chapter 01</span>
      </div>

      {/* Main Two-Column Composition */}
      <div className="max-w-[1380px] w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-12 items-center">
        {/* Left: Converging 3D Card Stack */}
        <div
          className="relative h-[340px] sm:h-[390px] flex items-center justify-center"
          style={{ perspective: '1400px' }}
        >
          {CONVERGE_CARDS.map((item) => (
            <div
              key={item.card.id}
              className="converge-card absolute w-[195px] sm:w-[225px] will-change-transform"
              style={{ transformStyle: 'preserve-3d' }}
            >
              <DocCard card={item.card} showBothSides />
            </div>
          ))}

          {/* Master TrustPass Card */}
          <div
            className="converge-master relative z-20 w-[210px] sm:w-[240px] will-change-transform"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <DocCard card={MASTER_CARD} />
          </div>
        </div>

        {/* Right: Staggered Giant Serif Copy */}
        <div className="space-y-2 md:space-y-3">
          {EDITORIAL_LINES.map((line) => (
            <h2
              key={line.text}
              className={`converge-line font-display-hero text-white will-change-transform ${line.indent}`}
              style={{ fontSize: 'clamp(42px, 5.8vw, 94px)' }}
            >
              {line.text}
            </h2>
          ))}

          <p className="converge-copy pt-5 md:pl-20 text-[16px] leading-[1.6] text-white/70 max-w-lg">
            Upload the event notice, see exactly what is missing, and show one QR at the desk.
          </p>
        </div>
      </div>

      <div className="h-4" aria-hidden="true" />
    </section>
  );
};
