import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import { gsap, ScrollTrigger, SplitText, prefersReducedMotion } from '../lib/gsap';
import { useRole } from '../context/RoleContext';
import { useAuth } from '../context/AuthContext';
import { DocCard, type DocCardSpec } from '../components/DocCard';

interface HeroCardPlacement {
  card: DocCardSpec;
  x: number; // viewport %
  y: number; // viewport %
  z: number; // -600 to +200
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  duration: number;
  delay: number;
  mobileKeep?: boolean;
}

const HERO_CARDS: HeroCardPlacement[] = [
  // Front cards (~30% = 6 cards: Aadhaar, PAN, Class 10, Class 12, Passport photo, Call letter)
  {
    card: {
      id: 'hc-1',
      title: 'Aadhaar Card',
      subtitle: 'UIDAI DigiLocker',
      color: 'slate',
      face: 'front',
      issuerVerified: true,
      holderName: 'Aarav Sharma',
      idNumber: 'XXXX-4821',
      statLeft: 'VERIFIED',
      statRight: 'SHA-256',
    },
    x: 10,
    y: 18,
    z: 140,
    rx: -14,
    ry: 22,
    rz: -11,
    scale: 1,
    duration: 6.4,
    delay: 0.2,
    mobileKeep: true,
  },
  {
    card: {
      id: 'hc-2',
      title: 'PAN Card',
      subtitle: 'Income Tax Dept',
      color: 'teal',
      face: 'front',
      issuerVerified: true,
      holderName: 'Aarav Sharma',
      idNumber: 'EPKPS7419K',
      statLeft: 'VERIFIED',
      statRight: 'AES-256',
    },
    x: 82,
    y: 16,
    z: 110,
    rx: 12,
    ry: -24,
    rz: 14,
    scale: 0.98,
    duration: 7.2,
    delay: 0.6,
    mobileKeep: true,
  },
  {
    card: {
      id: 'hc-3',
      title: 'Class 10 Marksheet',
      subtitle: 'CBSE Academic',
      color: 'sage',
      face: 'front',
      issuerVerified: true,
      holderName: 'Aarav Sharma',
      idNumber: 'CBSE-88412',
      statLeft: '96.4%',
      statRight: 'SIGNED',
    },
    x: 14,
    y: 72,
    z: 160,
    rx: 16,
    ry: 18,
    rz: 9,
    scale: 1.02,
    duration: 5.8,
    delay: 1.1,
    mobileKeep: true,
  },
  {
    card: {
      id: 'hc-4',
      title: 'Class 12 Marksheet',
      subtitle: 'CBSE Academic',
      color: 'violet',
      face: 'front',
      issuerVerified: true,
      holderName: 'Aarav Sharma',
      idNumber: 'CBSE-41907',
      statLeft: '95.8%',
      statRight: 'SIGNED',
    },
    x: 80,
    y: 74,
    z: 180,
    rx: -18,
    ry: -16,
    rz: -12,
    scale: 1.04,
    duration: 6.8,
    delay: 0.4,
    mobileKeep: true,
  },
  {
    card: {
      id: 'hc-5',
      title: 'Passport Photo',
      subtitle: '600 × 600 px',
      color: 'rust',
      face: 'front',
      issuerVerified: false,
      holderName: 'Aarav Sharma',
      idNumber: 'IMG-35x45',
      statLeft: '180 KB',
      statRight: 'LOCAL',
    },
    x: 31,
    y: 14,
    z: 30,
    rx: -10,
    ry: 12,
    rz: 7,
    scale: 0.9,
    duration: 8.1,
    delay: 0.9,
    mobileKeep: true,
  },
  {
    card: {
      id: 'hc-6',
      title: 'Drive Call Letter',
      subtitle: 'Placement Cell',
      color: 'mustard',
      face: 'front',
      issuerVerified: true,
      holderName: 'Aarav Sharma',
      idNumber: 'INV-0419',
      statLeft: 'DESK 04',
      statRight: 'PARSED',
    },
    x: 64,
    y: 80,
    z: 60,
    rx: 14,
    ry: -18,
    rz: -8,
    scale: 0.92,
    duration: 7.5,
    delay: 1.4,
    mobileKeep: true,
  },

  // Back cards (~70% = 12 cards across 8 muted palette tones and deep z space)
  {
    card: { id: 'hc-7', title: 'Transcript', color: 'graphite', face: 'back' },
    x: 5,
    y: 44,
    z: -120,
    rx: 22,
    ry: 30,
    rz: -18,
    scale: 0.86,
    duration: 7.8,
    delay: 0.3,
    mobileKeep: true,
  },
  {
    card: { id: 'hc-8', title: 'Institute ID', color: 'rose', face: 'back' },
    x: 91,
    y: 46,
    z: -90,
    rx: -20,
    ry: -28,
    rz: 20,
    scale: 0.88,
    duration: 6.2,
    delay: 0.8,
    mobileKeep: true,
  },
  {
    card: { id: 'hc-9', title: 'Resume PDF', color: 'slate', face: 'back' },
    x: 24,
    y: 36,
    z: -320,
    rx: -24,
    ry: 26,
    rz: 14,
    scale: 0.74,
    duration: 8.6,
    delay: 1.2,
  },
  {
    card: { id: 'hc-10', title: 'Internship NOC', color: 'sage', face: 'back' },
    x: 72,
    y: 32,
    z: -360,
    rx: 26,
    ry: -22,
    rz: -16,
    scale: 0.72,
    duration: 8.9,
    delay: 0.5,
  },
  {
    card: { id: 'hc-11', title: 'Degree Cert', color: 'violet', face: 'back' },
    x: 46,
    y: 12,
    z: -440,
    rx: -28,
    ry: 15,
    rz: 22,
    scale: 0.68,
    duration: 9.0,
    delay: 1.7,
  },
  {
    card: { id: 'hc-12', title: 'Gate Score', color: 'rust', face: 'back' },
    x: 40,
    y: 82,
    z: -280,
    rx: 18,
    ry: 28,
    rz: -24,
    scale: 0.76,
    duration: 7.1,
    delay: 1.0,
  },
  {
    card: { id: 'hc-13', title: 'Income Cert', color: 'teal', face: 'back' },
    x: 56,
    y: 22,
    z: -520,
    rx: 30,
    ry: -32,
    rz: 12,
    scale: 0.64,
    duration: 8.4,
    delay: 0.1,
  },
  {
    card: { id: 'hc-14', title: 'Bonafide', color: 'mustard', face: 'back' },
    x: 22,
    y: 62,
    z: -480,
    rx: -32,
    ry: 20,
    rz: -14,
    scale: 0.65,
    duration: 8.8,
    delay: 1.5,
  },
  {
    card: { id: 'hc-15', title: 'Domicile', color: 'rose', face: 'back' },
    x: 78,
    y: 58,
    z: -410,
    rx: 20,
    ry: -30,
    rz: 26,
    scale: 0.69,
    duration: 7.4,
    delay: 0.7,
  },
  {
    card: { id: 'hc-16', title: 'Offer Letter', color: 'graphite', face: 'back' },
    x: 88,
    y: 84,
    z: -220,
    rx: -16,
    ry: -20,
    rz: 16,
    scale: 0.79,
    duration: 6.6,
    delay: 1.3,
  },
  {
    card: { id: 'hc-17', title: 'Transfer Cert', color: 'slate', face: 'back' },
    x: 8,
    y: 84,
    z: -260,
    rx: 24,
    ry: 24,
    rz: -22,
    scale: 0.78,
    duration: 7.9,
    delay: 0.4,
  },
  {
    card: { id: 'hc-18', title: 'Fee Receipt', color: 'sage', face: 'back' },
    x: 52,
    y: 74,
    z: -580,
    rx: -26,
    ry: -18,
    rz: 19,
    scale: 0.62,
    duration: 9.0,
    delay: 1.9,
  },
];

/**
 * SCENE 1 — HERO (Black, 100vh pinned for first 120vh of scroll).
 * Features SplitText headline rise, 18 3D DocCards (8 on mobile), idle drift,
 * depth blur, pointer parallax via gsap.quickTo, and role-bound CTA.
 */
export const Hero: React.FC = () => {
  const { role } = useRole();
  const sectionRef = useRef<HTMLElement | null>(null);
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const visibleCards = isMobile
    ? HERO_CARDS.filter((c) => c.mobileKeep).slice(0, 8)
    : HERO_CARDS;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reduced = prefersReducedMotion();

    const ctx = gsap.context(() => {
      // SplitText headline staggered character rise on load
      if (headlineRef.current && !reduced) {
        const split = new SplitText(headlineRef.current, { type: 'chars,words' });
        gsap.from(split.chars, {
          yPercent: 110,
          opacity: 0,
          stagger: 0.022,
          duration: 0.9,
          ease: 'expo.out',
          delay: 0.15,
        });
      }

      const cardNodes = gsap.utils.toArray<HTMLElement>('.hero-doc-card');

      // Idle drift animation per card (disabled on reduced motion)
      if (!reduced) {
        cardNodes.forEach((node, idx) => {
          const cfg = visibleCards[idx];
          if (!cfg) return;
          gsap.to(node, {
            y: '+=14',
            duration: cfg.duration,
            delay: cfg.delay,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        });
      }

      // Pointer parallax via gsap.quickTo (desktop / fine pointer only)
      const isTouch = window.matchMedia('(pointer: coarse)').matches;
      let removeMouseListener: (() => void) | null = null;
      if (!reduced && !isTouch && fieldRef.current) {
        const qRotY = gsap.quickTo(fieldRef.current, 'rotateY', {
          duration: 0.7,
          ease: 'power3.out',
        });
        const qRotX = gsap.quickTo(fieldRef.current, 'rotateX', {
          duration: 0.7,
          ease: 'power3.out',
        });
        const qX = gsap.quickTo(fieldRef.current, 'x', {
          duration: 0.7,
          ease: 'power3.out',
        });
        const qY = gsap.quickTo(fieldRef.current, 'y', {
          duration: 0.7,
          ease: 'power3.out',
        });

        const onMouseMove = (e: MouseEvent) => {
          const nx = (e.clientX / window.innerWidth - 0.5) * 2;
          const ny = (e.clientY / window.innerHeight - 0.5) * 2;
          qRotY(nx * 6);
          qRotX(-ny * 6);
          qX(nx * -18);
          qY(ny * -14);
        };

        window.addEventListener('mousemove', onMouseMove, { passive: true });
        removeMouseListener = () => window.removeEventListener('mousemove', onMouseMove);
      }

      // Pinned scroll transition out of Hero
      if (!reduced) {
        const mm = gsap.matchMedia();
        mm.add('(min-width: 768px)', () => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: '+=120%',
              pin: true,
              scrub: 0.75,
              anticipatePin: 1,
            },
          });

          tl.to(
            '.hero-copy-layer',
            {
              scale: 1.18,
              opacity: 0,
              ease: 'none',
            },
            0
          );

          tl.to(
            cardNodes,
            {
              z: (i: number) => (visibleCards[i]?.z ?? 0) + 180,
              opacity: 0.15,
              stagger: { each: 0.012, from: 'edges' },
              ease: 'none',
            },
            0.15
          );
        });

        mm.add('(max-width: 767px)', () => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: '+=72%',
              pin: true,
              scrub: 0.75,
            },
          });

          tl.to(
            '.hero-copy-layer',
            {
              scale: 1.12,
              opacity: 0,
              ease: 'none',
            },
            0
          );
        });
      }

      return () => {
        removeMouseListener?.();
      };
    }, sectionRef);

    return () => ctx.revert();
  }, [visibleCards]);

  const { isAuthenticated, user } = useAuth();
  const dashboardTarget = user?.role === 'candidate' ? '/student' : '/organizer';
  const ctaLabel = role === 'student' ? 'Upload my documents' : 'Create an event';
  const ctaTarget = isAuthenticated && user
    ? dashboardTarget
    : role === 'student'
      ? '/register?role=student'
      : '/register?role=organizer';

  return (
    <section
      ref={sectionRef}
      id="hero"
      className="relative min-h-screen h-screen w-full bg-ink text-white overflow-hidden flex flex-col justify-between px-5 md:px-10 pt-24 pb-16"
    >
      {/* 3D Floating DocCard Field */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ perspective: '1400px' }}
      >
        <div
          ref={fieldRef}
          className="relative w-full h-full will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {visibleCards.map((item) => {
            const isFar = item.z < -200;
            return (
              <div
                key={item.card.id}
                className="hero-doc-card absolute will-change-transform"
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  width: isMobile ? '104px' : '142px',
                  transform: `translate3d(-50%, -50%, ${item.z}px) rotateX(${item.rx}deg) rotateY(${item.ry}deg) rotateZ(${item.rz}deg) scale(${item.scale})`,
                  opacity: isFar ? 0.52 : 0.94,
                  filter: isFar ? 'blur(1px)' : 'none',
                }}
              >
                <DocCard card={item.card} compact={isMobile} />
              </div>
            );
          })}
        </div>

        {/* Subtle radial vignette for crisp headline contrast */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.28) 55%, rgba(0,0,0,0.65) 100%)',
          }}
        />
      </div>

      {/* Top spacer */}
      <div className="h-4" aria-hidden="true" />

      {/* Center Display Headline & Role-Synced CTA */}
      <div className="hero-copy-layer relative z-20 max-w-[1380px] mx-auto text-center px-2 will-change-transform">
        <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-mint">
          TrustPass · Coming to your phone
        </p>

        <h1
          ref={headlineRef}
          className="font-display-hero text-white mt-4 overflow-hidden"
          style={{ fontSize: 'clamp(48px, 8.2vw, 152px)' }}
        >
          ONE PASS. EVERY DOCUMENT.
        </h1>

        <p className="mt-5 text-[15px] md:text-[18px] text-white/78 max-w-xl mx-auto">
          A verified pass for every event you attend.
        </p>

        <div className="mt-7 flex items-center justify-center">
          <Link
            to={ctaTarget}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-white text-ink text-sm font-semibold hover:bg-mint transition-colors shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={16} weight="bold" />
          </Link>
        </div>
      </div>

      {/* Bottom Corner Editorial Chapter Labels */}
      <div className="relative z-20 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-white/55">
        <span>Never lose a chance</span>
        <span>Chapter 01</span>
      </div>
    </section>
  );
};
