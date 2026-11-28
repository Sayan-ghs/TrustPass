import React, { useEffect, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import type { PhoneScreenTheme } from './PassScreen';

interface Phone3DProps {
  variant?: 'copper' | 'graphite';
  screenTheme?: PhoneScreenTheme;
  rotationY?: number;
  width?: number;
  idleSway?: boolean;
  interactiveTilt?: boolean;
  clickableRotate?: boolean;
  onRotateToggle?: (flipped: boolean) => void;
  showAmberGlow?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Pure CSS 3D Phone hardware component (no WebGL).
 * Six-face extruded body with rounded screen bezel, dynamic island,
 * diagonal glass reflection, rear camera cluster, 3x3 dot plate,
 * ground shadow ellipse, optional amber glow, idle sway, and pointer tilt.
 */
export const Phone3D: React.FC<Phone3DProps> = ({
  variant = 'copper',
  screenTheme = 'light',
  rotationY = 0,
  width = 256,
  idleSway = true,
  interactiveTilt = true,
  clickableRotate = false,
  onRotateToggle,
  showAmberGlow = false,
  className = '',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [manualFlip, setManualFlip] = useState(false);
  const [flicker, setFlicker] = useState(false);
  const prevThemeRef = useRef<PhoneScreenTheme>(screenTheme);

  // Trigger a crisp 120ms CRT flicker whenever the screen theme changes.
  useEffect(() => {
    if (prevThemeRef.current !== screenTheme) {
      prevThemeRef.current = screenTheme;
      setFlicker(true);
      const t = window.setTimeout(() => setFlicker(false), 130);
      return () => window.clearTimeout(t);
    }
  }, [screenTheme]);

  // Apply controlled rotationY + manual click flip smoothly.
  useEffect(() => {
    if (!bodyRef.current) return;
    const totalY = rotationY + (manualFlip ? 180 : 0);
    gsap.to(bodyRef.current, {
      rotateY: totalY,
      duration: manualFlip ? 0.75 : 0.35,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }, [rotationY, manualFlip]);

  // Subtle idle float and sway when reduced motion is off.
  useEffect(() => {
    if (!idleSway || !containerRef.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.to(containerRef.current, {
        y: -8,
        duration: 2.8,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }, containerRef);
    return () => ctx.revert();
  }, [idleSway]);

  // Pointer tilt via gsap.quickTo on non-touch viewports.
  useEffect(() => {
    if (!interactiveTilt || !bodyRef.current || prefersReducedMotion()) return;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (isTouch) return;

    const el = bodyRef.current;
    const qx = gsap.quickTo(el, 'rotateX', { duration: 0.45, ease: 'power3.out' });
    const qz = gsap.quickTo(el, 'rotateZ', { duration: 0.45, ease: 'power3.out' });

    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      qx(-ny * 6);
      qz(nx * 2.5);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [interactiveTilt]);

  const handleToggleFlip = () => {
    if (!clickableRotate) return;
    setManualFlip((prev) => {
      const next = !prev;
      onRotateToggle?.(next);
      return next;
    });
  };

  const depth = 10;
  const height = Math.round(width * 2.05);
  const metalClass = variant === 'copper' ? 'bg-copper-metal' : 'bg-graphite-metal';
  const rimHighlight =
    variant === 'copper' ? 'rgba(255,222,190,0.45)' : 'rgba(255,255,255,0.22)';

  return (
    <div
      ref={containerRef}
      className={`phone-scene relative inline-flex flex-col items-center justify-center ${className}`}
    >
      {/* Optional amber radial glow behind copper hardware */}
      {showAmberGlow && (
        <div
          aria-hidden="true"
          className="absolute inset-0 -m-16 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(255,159,67,0.32) 0%, rgba(200,115,59,0.12) 45%, transparent 72%)',
            mixBlendMode: 'screen',
            filter: 'blur(18px)',
          }}
        />
      )}

      <div
        ref={bodyRef}
        role={clickableRotate ? 'button' : undefined}
        tabIndex={clickableRotate ? 0 : undefined}
        aria-label={clickableRotate ? 'Rotate 3D phone to inspect front and back' : undefined}
        onClick={handleToggleFlip}
        onKeyDown={(e) => {
          if (clickableRotate && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleToggleFlip();
          }
        }}
        className={`phone-body ${clickableRotate ? 'cursor-pointer' : ''}`}
        style={
          {
            '--w': `${width}px`,
            width: `${width}px`,
            height: `${height}px`,
          } as React.CSSProperties
        }
      >
        {/* FRONT FACE (Screen + Bezel + Dynamic Island + Glass Reflection) */}
        <div
          className="phone-face rounded-[44px] bg-[#09090B] p-[10px] shadow-[0_30px_70px_rgba(0,0,0,0.55)]"
          style={{
            transform: `translateZ(${depth / 2}px)`,
            boxShadow: `inset 0 0 0 1.5px ${rimHighlight}, 0 28px 60px rgba(0,0,0,0.45)`,
          }}
        >
          <div
            className={`w-full h-full rounded-[34px] overflow-hidden relative bg-black ${
              flicker ? 'animate-crt-flicker' : ''
            }`}
          >
            {/* Dynamic Island */}
            <div
              aria-hidden="true"
              className="absolute top-2.5 left-1/2 -translate-x-1/2 w-[74px] h-[20px] rounded-full bg-black z-30 flex items-center justify-end pr-2 border border-white/10"
            >
              <span className="w-2 h-2 rounded-full bg-[#152238] ring-1 ring-white/15" />
            </div>

            {/* Active Screen Children */}
            <div className="w-full h-full relative z-10">{children}</div>

            {/* Diagonal Glass Reflection Overlay */}
            <div
              aria-hidden="true"
              className="absolute inset-0 z-20 pointer-events-none"
              style={{
                background:
                  'linear-gradient(125deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 34%, transparent 36%, transparent 100%)',
              }}
            />
          </div>
        </div>

        {/* BACK FACE (Copper/Graphite Shell + Camera Cluster + 3x3 Dot Plate) */}
        <div
          className={`phone-face rounded-[44px] ${metalClass} p-5 flex flex-col justify-between`}
          style={{
            transform: `translateZ(-${depth / 2}px) rotateY(180deg)`,
            boxShadow: `inset 0 0 0 1.5px ${rimHighlight}`,
          }}
        >
          {/* Camera Cluster (3 glossy lenses in rounded square) */}
          <div
            className="w-[104px] h-[104px] rounded-[26px] p-2.5 grid grid-cols-2 grid-rows-2 gap-2 relative"
            style={{
              background:
                'linear-gradient(145deg, rgba(0,0,0,0.28), rgba(255,255,255,0.08))',
              border: '1px solid rgba(255,255,255,0.22)',
              boxShadow: '0 8px 18px rgba(0,0,0,0.35)',
            }}
          >
            {[0, 1, 2].map((lensIdx) => (
              <div
                key={lensIdx}
                className={`w-9 h-9 rounded-full flex items-center justify-center ${
                  lensIdx === 1 ? 'row-span-2 self-center justify-self-end' : ''
                }`}
                style={{
                  background:
                    'radial-gradient(circle at 35% 35%, #3D4250 0%, #101216 55%, #050507 100%)',
                  border: '2px solid rgba(255,255,255,0.2)',
                  boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85)',
                }}
              >
                <div
                  className="w-4 h-4 rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle at 30% 30%, rgba(124,240,180,0.55) 0%, #141A29 45%, #000 100%)',
                  }}
                />
              </div>
            ))}
            {/* Flash dot */}
            <div className="absolute top-2.5 right-3.5 w-3 h-3 rounded-full bg-[#F8E7C8] border border-black/30" />
          </div>

          {/* Centered 3x3 Dot Emblem Plate */}
          <div className="mx-auto my-auto w-12 h-12 rounded-[14px] bg-black/15 border border-white/20 flex items-center justify-center">
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 9 }).map((_, idx) => (
                <span
                  key={idx}
                  className="w-1.5 h-1.5 rounded-full bg-white/75"
                />
              ))}
            </div>
          </div>

          {/* Subtle engraved micro-spec */}
          <div className="text-center font-mono text-[8px] uppercase tracking-[0.26em] text-white/55">
            TrustPass Hardware Key
          </div>
        </div>

        {/* RIGHT SIDE EXTRUSION */}
        <div
          aria-hidden="true"
          className={`absolute top-[36px] bottom-[36px] ${metalClass}`}
          style={{
            width: `${depth}px`,
            right: `-${depth / 2}px`,
            transform: 'rotateY(90deg)',
            boxShadow: `inset 0 0 0 1px ${rimHighlight}`,
          }}
        />

        {/* LEFT SIDE EXTRUSION */}
        <div
          aria-hidden="true"
          className={`absolute top-[36px] bottom-[36px] ${metalClass}`}
          style={{
            width: `${depth}px`,
            left: `-${depth / 2}px`,
            transform: 'rotateY(-90deg)',
            boxShadow: `inset 0 0 0 1px ${rimHighlight}`,
          }}
        />

        {/* TOP SIDE EXTRUSION */}
        <div
          aria-hidden="true"
          className={`absolute left-[36px] right-[36px] ${metalClass}`}
          style={{
            height: `${depth}px`,
            top: `-${depth / 2}px`,
            transform: 'rotateX(90deg)',
            boxShadow: `inset 0 0 0 1px ${rimHighlight}`,
          }}
        />

        {/* BOTTOM SIDE EXTRUSION */}
        <div
          aria-hidden="true"
          className={`absolute left-[36px] right-[36px] ${metalClass}`}
          style={{
            height: `${depth}px`,
            bottom: `-${depth / 2}px`,
            transform: 'rotateX(-90deg)',
            boxShadow: `inset 0 0 0 1px ${rimHighlight}`,
          }}
        />
      </div>

      {/* Soft ground shadow ellipse */}
      <div
        aria-hidden="true"
        className="mt-6 h-5 rounded-full pointer-events-none"
        style={{
          width: `${Math.round(width * 0.8)}px`,
          background:
            'radial-gradient(ellipse at center, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 72%)',
          filter: 'blur(6px)',
        }}
      />
    </div>
  );
};
