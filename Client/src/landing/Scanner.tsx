import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, ArrowDown, WarningOctagon, ArrowCounterClockwise } from '@phosphor-icons/react';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import { Phone3D } from '../components/Phone3D';
import { PassScreen, type PhoneScreenTheme } from '../components/PassScreen';

interface HudTile {
  id: string;
  label: string;
  statusText: string;
  tamperedLabel?: string;
  type: 'verified' | 'self';
}

const HUD_TILES: HudTile[] = [
  { id: 't1', label: 'AADHAAR', statusText: 'ISSUER VERIFIED ✓', type: 'verified' },
  { id: 't2', label: 'PAN', statusText: 'ISSUER VERIFIED ✓', type: 'verified' },
  { id: 't3', label: 'CLASS 10', statusText: 'ISSUER VERIFIED ✓', type: 'verified' },
  {
    id: 't4',
    label: 'MARKSHEET',
    statusText: 'ISSUER VERIFIED ✓',
    tamperedLabel: 'MARKSHEET ▸ ALTERED ✕',
    type: 'verified',
  },
  { id: 't5', label: 'TRANSCRIPT', statusText: 'ISSUER VERIFIED ✓', type: 'verified' },
  { id: 't6', label: 'PASSPORT PHOTO', statusText: 'SELF DECLARED !', type: 'self' },
  { id: 't7', label: 'CALL LETTER', statusText: 'ISSUER VERIFIED ✓', type: 'verified' },
  { id: 't8', label: 'RESUME', statusText: 'SELF DECLARED !', type: 'self' },
  { id: 't9', label: 'INSTITUTE ID', statusText: 'ISSUER VERIFIED ✓', type: 'verified' },
];

const THEMES: PhoneScreenTheme[] = ['light', 'mono', 'dark'];

/**
 * SCENE 6 — QUADRIX SCANNER (Dark HUD #0B0B0C, pinned 300vh desktop).
 * Features 40px grid, edge crosshairs, copper Phone3D with 4s CRT theme cycling,
 * scrubbed 0->180->0 rotation, amber laser sweep, 9 emerging document HUD tiles,
 * Doto 0/9 -> 9/9 counter, ALL CLEAR stamp, and interactive SIMULATE TAMPER glitch.
 */
export const Scanner: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const laserRef = useRef<HTMLDivElement | null>(null);
  const [themeIndex, setThemeIndex] = useState(0);
  const [scrubRotY, setScrubRotY] = useState(0);
  const [revealedCount, setRevealedCount] = useState(prefersReducedMotion() ? 9 : 0);
  const [allClearVisible, setAllClearVisible] = useState(prefersReducedMotion());
  const [tampered, setTampered] = useState(false);
  const [tamperTick, setTamperTick] = useState(0);
  const [activeHudTab, setActiveHudTab] = useState<'PASS' | 'CHECKS' | 'AUDIT'>('CHECKS');
  const reduced = prefersReducedMotion();

  // Cycle screen theme light -> mono green -> dark mint every 4 seconds
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setThemeIndex((prev) => (prev + 1) % THEMES.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [reduced]);

  // Scrubbed ScrollTrigger choreography
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reduced) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      const tileEls = gsap.utils.toArray<HTMLElement>('.scanner-hud-tile');

      const build = (endVal: string) => {
        gsap.set(tileEls, { opacity: 0, x: -90, scale: 0.92 });
        if (laserRef.current) {
          gsap.set(laserRef.current, { yPercent: -100, opacity: 0 });
        }

        const proxy = { rot: 0, count: 0 };

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: endVal,
            pin: true,
            scrub: 0.65,
            anticipatePin: 1,
            onUpdate: (self) => {
              const p = self.progress;
              // Sync React counter & ALL CLEAR state cleanly with timeline progress
              if (p < 0.48) {
                setRevealedCount(0);
                setAllClearVisible(false);
              } else if (p < 0.86) {
                const ratio = (p - 0.48) / 0.38;
                setRevealedCount(Math.min(9, Math.max(1, Math.ceil(ratio * 9))));
                setAllClearVisible(false);
              } else {
                setRevealedCount(9);
                setAllClearVisible(true);
              }
            },
          },
        });

        // Phase 1: Rotate copper phone 0 -> 180deg (reveal camera back) -> 0deg (front)
        tl.to(
          proxy,
          {
            rot: 180,
            duration: 0.22,
            ease: 'none',
            onUpdate: () => setScrubRotY(proxy.rot),
          },
          0.02
        );
        tl.to(
          proxy,
          {
            rot: 0,
            duration: 0.22,
            ease: 'none',
            onUpdate: () => setScrubRotY(proxy.rot),
          },
          0.25
        );

        // Phase 2: Horizontal amber laser sweeps top to bottom across phone screen
        if (laserRef.current) {
          tl.to(laserRef.current, { opacity: 1, duration: 0.03, ease: 'none' }, 0.44);
          tl.fromTo(
            laserRef.current,
            { y: 12 },
            { y: 420, duration: 0.14, ease: 'none' },
            0.45
          );
          tl.to(laserRef.current, { opacity: 0, duration: 0.03, ease: 'none' }, 0.59);
        }

        // Phase 3: Nine document tiles emerge from phone rect into right HUD column
        tl.to(
          tileEls,
          {
            opacity: 1,
            x: 0,
            scale: 1,
            stagger: 0.036,
            duration: 0.09,
            ease: 'power3.out',
          },
          0.49
        );
      };

      mm.add('(min-width: 768px)', () => build('+=300%'));
      mm.add('(max-width: 767px)', () => build('+=170%'));
    }, sectionRef);

    return () => ctx.revert();
  }, [reduced]);

  const handleRunVerification = () => {
    // Allow users who click "RUN VERIFICATION ↓" to trigger an immediate sweep & reveal
    if (laserRef.current) {
      gsap.fromTo(
        laserRef.current,
        { y: 12, opacity: 1 },
        {
          y: 420,
          opacity: 0,
          duration: 0.75,
          ease: 'power2.inOut',
        }
      );
    }
    const tileEls = sectionRef.current?.querySelectorAll('.scanner-hud-tile');
    if (tileEls) {
      gsap.to(tileEls, {
        opacity: 1,
        x: 0,
        scale: 1,
        stagger: 0.055,
        duration: 0.35,
        ease: 'power3.out',
      });
    }
    setRevealedCount(9);
    setAllClearVisible(true);
    setTampered(false);
  };

  const handleToggleTamper = () => {
    setTampered((prev) => {
      const next = !prev;
      if (next) {
        setTamperTick((t) => t + 1);
        setRevealedCount(9);
        setAllClearVisible(true);
        const tileEls = sectionRef.current?.querySelectorAll('.scanner-hud-tile');
        if (tileEls) {
          gsap.set(tileEls, { opacity: 1, x: 0, scale: 1 });
        }
      }
      return next;
    });
  };

  return (
    <section
      ref={sectionRef}
      id="scanner"
      className="relative min-h-screen w-full bg-hud-grid text-white overflow-hidden flex flex-col justify-between px-5 md:px-10 py-16 md:py-20"
    >
      {/* Scanline overlay */}
      <div aria-hidden="true" className="absolute inset-0 hud-scanlines pointer-events-none" />

      {/* Dashed horizontal horizon line crossing the viewport */}
      <div
        aria-hidden="true"
        className="absolute left-0 right-0 top-1/2 -translate-y-1/2 border-t border-dashed border-white/15 pointer-events-none"
      />

      {/* Crosshair tick marks at the 4 corners and mid-edges */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-4 md:inset-6">
        <span className="absolute top-0 left-0 font-mono text-xs text-white/30">+</span>
        <span className="absolute top-0 left-1/2 -translate-x-1/2 font-mono text-xs text-white/25">+</span>
        <span className="absolute top-0 right-0 font-mono text-xs text-white/30">+</span>
        <span className="absolute top-1/2 left-0 -translate-y-1/2 font-mono text-xs text-white/25">+</span>
        <span className="absolute top-1/2 right-0 -translate-y-1/2 font-mono text-xs text-white/25">+</span>
        <span className="absolute bottom-0 left-0 font-mono text-xs text-white/30">+</span>
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 font-mono text-xs text-white/25">+</span>
        <span className="absolute bottom-0 right-0 font-mono text-xs text-white/30">+</span>
      </div>

      {/* Top HUD Bar */}
      <div className="relative z-20 max-w-[1380px] w-full mx-auto flex items-center justify-between pt-4">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/75">
          <ShieldCheck size={15} weight="fill" className="text-amber" />
          <span>TrustPass // HUD</span>
        </div>

        <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.18em]">
          {(['PASS', 'CHECKS', 'AUDIT'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveHudTab(tab);
                if (tab === 'CHECKS') handleRunVerification();
              }}
              className={`transition-colors cursor-pointer ${
                activeHudTab === tab ? 'text-amber' : 'text-white/50 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Middle Interactive Stage: Copper Phone Center + Emerging 9-Tile HUD Column Right */}
      <div className="relative z-20 max-w-[1380px] w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-[minmax(0,0.8fr)_300px_minmax(0,1fr)] gap-8 items-center">
        {/* Left: Status readout */}
        <div className="hidden lg:flex flex-col justify-center space-y-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber">
              Active Channel · {activeHudTab}
            </p>
            <div className="mt-2 font-hud text-6xl font-bold text-white tabular">
              {revealedCount}/9
            </div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-mute mt-1">
              Merkle leaves verified
            </p>
          </div>

          <div className="space-y-1.5 font-mono text-[11px] uppercase tracking-wider text-white/60">
            <div>Screen Mode: {THEMES[themeIndex]}</div>
            <div>Signature: ECDSA P-256</div>
            <div>Plaintext on wire: 0 bytes</div>
          </div>

          <button
            type="button"
            onClick={handleToggleTamper}
            className={`w-fit inline-flex items-center gap-2 px-4 py-2 rounded-full border font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
              tampered
                ? 'bg-rose/20 border-rose text-rose'
                : 'bg-white/[0.04] border-white/20 text-white/85 hover:border-rose hover:text-rose'
            }`}
          >
            {tampered ? <ArrowCounterClockwise size={14} /> : <WarningOctagon size={14} />}
            <span>{tampered ? 'Reset Integrity' : 'Simulate Tamper'}</span>
          </button>
        </div>

        {/* Center: Copper Phone3D + Sweeping Amber Laser */}
        <div className="relative flex items-center justify-center">
          <div className="relative">
            <Phone3D
              variant="copper"
              screenTheme={THEMES[themeIndex]}
              rotationY={scrubRotY}
              width={236}
              idleSway={!reduced}
              interactiveTilt={!reduced}
              clickableRotate
              showAmberGlow
            >
              <PassScreen theme={THEMES[themeIndex]} />
            </Phone3D>

            {/* Horizontal Amber Laser Line sweeping across screen */}
            <div
              ref={laserRef}
              aria-hidden="true"
              className="absolute left-3 right-3 top-6 h-[2px] z-40 pointer-events-none opacity-0"
              style={{
                background: '#FF9F43',
                boxShadow:
                  '0 0 14px 3px rgba(255,159,67,0.9), 0 0 36px 8px rgba(255,159,67,0.45)',
              }}
            />
          </div>
        </div>

        {/* Right: 9 Emerging Document Tiles + Counter + ALL CLEAR Stamp */}
        <div className="space-y-2.5 max-w-md w-full mx-auto lg:mx-0">
          <div className="flex items-center justify-between lg:hidden pb-2">
            <span className="font-hud text-3xl font-bold text-white tabular">
              {revealedCount}/9
            </span>
            <button
              type="button"
              onClick={handleToggleTamper}
              className="px-3 py-1.5 rounded-full border border-rose/50 text-rose font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              {tampered ? 'Reset Integrity' : 'Simulate Tamper'}
            </button>
          </div>

          <div className="space-y-1.5">
            {HUD_TILES.map((tile) => {
              const isTamperedRow = tampered && tile.id === 't4';
              return (
                <div
                  key={`${tile.id}-${isTamperedRow ? tamperTick : 0}`}
                  className={`scanner-hud-tile px-3.5 py-2 rounded-[10px] border font-mono text-[11px] uppercase tracking-wider flex items-center justify-between gap-2 will-change-transform ${
                    isTamperedRow
                      ? 'bg-rose/18 border-rose text-rose animate-glitch-shake font-semibold'
                      : tile.type === 'verified'
                        ? 'bg-white/[0.04] border-white/12 text-white/90'
                        : 'bg-amber/[0.07] border-amber/30 text-amber'
                  }`}
                >
                  {isTamperedRow ? (
                    <span>{tile.tamperedLabel}</span>
                  ) : (
                    <>
                      <span>{tile.label} ▸</span>
                      <span
                        className={
                          tile.type === 'verified' ? 'text-mint' : 'text-amber'
                        }
                      >
                        {tile.statusText}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Final Stamp */}
          <div
            className={`pt-2 transition-all duration-300 ${
              allClearVisible ? 'opacity-100 translate-y-0' : 'opacity-20 translate-y-2'
            }`}
          >
            <div
              className={`rounded-[12px] border px-4 py-3 flex items-center justify-between ${
                tampered
                  ? 'bg-rose/15 border-rose text-rose'
                  : 'bg-mint/12 border-mint/45 text-mint'
              }`}
            >
              <span className="font-hud text-2xl font-bold uppercase tracking-wider">
                {tampered ? 'TAMPER DETECTED' : 'ALL CLEAR'}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-widest">
                {tampered ? 'HASH MISMATCH' : '6/6 PASSED'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom HUD Footer: Left Doto Title + 5 Stripes, Right Paragraph + Amber CTA */}
      <div className="relative z-20 max-w-[1380px] w-full mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-end pt-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-mute">
            Verification Program
          </p>
          <h2 className="font-hud text-4xl sm:text-5xl md:text-6xl uppercase tracking-wider text-white leading-none mt-1.5">
            SCAN PASS
          </h2>

          {/* Five stacked thin stripes in decreasing length */}
          <div className="mt-3 space-y-1" aria-hidden="true">
            <div className="h-[3px] w-48 rounded-full bg-mint" />
            <div className="h-[3px] w-40 rounded-full bg-amber" />
            <div className="h-[3px] w-32 rounded-full bg-rose" />
            <div className="h-[3px] w-24 rounded-full bg-[#7A5CA8]" />
            <div className="h-[3px] w-16 rounded-full bg-[#3B5B8C]" />
          </div>

          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/75 mt-3">
            Six checks · One scan
          </p>
        </div>

        <div className="md:text-right flex flex-col md:items-end gap-3">
          <p className="font-mono text-[11px] uppercase tracking-wider leading-relaxed text-white/65 max-w-md">
            Every file is hashed into a Merkle commitment on the candidate&apos;s phone. Alter even a single pixel after commit and the verification beam flags it immediately.
          </p>

          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            <button
              type="button"
              onClick={handleRunVerification}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-amber text-amber hover:bg-amber hover:text-ink font-mono text-[11px] uppercase tracking-wider font-semibold transition-colors cursor-pointer"
            >
              <span>RUN VERIFICATION</span>
              <ArrowDown size={14} weight="bold" />
            </button>
          </div>

          <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-widest text-white/40">
            <span>SCROLL TO SCAN</span>
            <span aria-hidden="true">·</span>
            <span>CLICK PHONE TO ROTATE</span>
          </div>
        </div>
      </div>
    </section>
  );
};
