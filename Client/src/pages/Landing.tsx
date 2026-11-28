import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { createSmoothScroll } from '../lib/lenis';
import { gsap, ScrollTrigger } from '../lib/gsap';
import { Header } from '../components/Header';
import { FloatingCTA } from '../components/FloatingCTA';
import { DemoRoleModal } from '../components/DemoRoleModal';
import { Hero } from '../landing/Hero';
import { Converge } from '../landing/Converge';
import { FloodPhone } from '../landing/FloodPhone';
import { Statement } from '../landing/Statement';
import { TinyWorld } from '../landing/TinyWorld';

// Lazy-load heavier below-the-fold scenes to keep initial landing payload lean.
const Scanner = React.lazy(() =>
  import('../landing/Scanner').then((m) => ({ default: m.Scanner }))
);
const FourCards = React.lazy(() =>
  import('../landing/FourCards').then((m) => ({ default: m.FourCards }))
);
const TwoSides = React.lazy(() =>
  import('../landing/TwoSides').then((m) => ({ default: m.TwoSides }))
);
const Faq = React.lazy(() =>
  import('../landing/Faq').then((m) => ({ default: m.Faq }))
);
const Footer = React.lazy(() =>
  import('../landing/Footer').then((m) => ({ default: m.Footer }))
);

/**
 * TrustPass 9-Scene Landing Experience (/):
 * Syncs Lenis smooth scroll with GSAP ScrollTrigger, refreshes triggers after web fonts load,
 * dynamically inverts header contrast over mint/cream chapters, and opens the Demo Role Modal.
 */
export const Landing: React.FC = () => {
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [headerInverted, setHeaderInverted] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  // Initialize Lenis smooth scroll synced to GSAP ticker and refresh ScrollTrigger after fonts load.
  useEffect(() => {
    const smooth = createSmoothScroll();

    const refreshAfterFonts = () => {
      ScrollTrigger.refresh();
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refreshAfterFonts).catch(() => {});
    }
    const delayedRefresh = window.setTimeout(refreshAfterFonts, 600);

    return () => {
      window.clearTimeout(delayedRefresh);
      smooth.destroy();
      ScrollTrigger.getAll().forEach((st) => st.kill());
    };
  }, []);

  // Track scroll position to toggle floating nav pill and light/dark header ink.
  useEffect(() => {
    let rafId = 0;

    const evaluateHeader = () => {
      setScrolledPastHero(window.scrollY > window.innerHeight * 0.72);

      const lightSections = document.querySelectorAll<HTMLElement>('[data-light-header="true"]');
      let isOverLight = false;
      for (const el of lightSections) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= 64 && rect.bottom >= 64) {
          isOverLight = true;
          break;
        }
      }
      setHeaderInverted(isOverLight);
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(evaluateHeader);
    };

    evaluateHeader();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    gsap.to(window, {
      duration: 0.9,
      scrollTo: { y: target, offsetY: 20 },
      ease: 'power3.out',
    });
  }, []);

  return (
    <div className="min-h-screen w-full bg-ink text-white selection:bg-mint selection:text-ink">
      <Header
        scrolledPastHero={scrolledPastHero}
        inverted={headerInverted}
        onNavigateSection={handleNavigateSection}
      />

      <main>
        {/* Scenes 1–3: Hero -> Converge -> Flood + Phone */}
        <Hero />
        <Converge />
        <FloodPhone />

        {/* Scenes 4–5: Cream Statement Sheet -> Tiny World */}
        <Statement />
        <TinyWorld />

        {/* Scenes 6–9: Lazy-loaded Quadrix Scanner -> Four Cards -> Two Sides -> FAQ -> Footer */}
        <Suspense
          fallback={
            <div className="min-h-[60vh] bg-ink2 flex items-center justify-center font-mono text-xs uppercase tracking-widest text-mute">
              Loading verification showcase…
            </div>
          }
        >
          <Scanner />
          <FourCards />
          <TwoSides />
          <Faq />
          <Footer />
        </Suspense>
      </main>

      <FloatingCTA
        inverted={headerInverted}
        onClick={() => setDemoModalOpen(true)}
      />

      <DemoRoleModal
        open={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
      />
    </div>
  );
};
