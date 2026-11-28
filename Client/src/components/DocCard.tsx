import React from 'react';
import { ShieldCheck, CheckCircle, Fingerprint, QrCode, IdentificationCard } from '@phosphor-icons/react';
import type { DocCardColor } from '../types';

export const DOC_CARD_PALETTE: Record<DocCardColor, string> = {
  slate: '#3B5B8C',
  rust: '#B5653A',
  sage: '#5F8F6B',
  violet: '#7A5CA8',
  mustard: '#C9A23F',
  teal: '#2F7F86',
  rose: '#B35A7A',
  graphite: '#3A3A3F',
};

export interface DocCardSpec {
  id: string;
  title: string;
  subtitle?: string;
  color: DocCardColor;
  face: 'front' | 'back';
  issuerVerified?: boolean;
  holderName?: string;
  idNumber?: string;
  issueDate?: string;
  statLeft?: string;
  statRight?: string;
  variant?: 'document' | 'trustpass';
  merkleShort?: string;
}

interface DocCardProps {
  card: DocCardSpec;
  className?: string;
  style?: React.CSSProperties;
  showBothSides?: boolean;
  compact?: boolean;
}

/**
 * Reusable 5:7 portrait document card supporting both front (cream verified layout),
 * back (solid muted palette with geometric emblem), and true 3D two-sided flipping.
 */
export const DocCard = React.forwardRef<HTMLDivElement, DocCardProps>(
  ({ card, className = '', style, showBothSides = false, compact = false }, ref) => {
    const bgHex = DOC_CARD_PALETTE[card.color] || DOC_CARD_PALETTE.slate;
    const isMasterPass = card.variant === 'trustpass';

    const frontFace = isMasterPass ? (
      <div
        className="w-full h-full rounded-[14px] bg-ink2 text-white border border-mint/40 p-4 flex flex-col justify-between shadow-[0_24px_60px_rgba(0,0,0,0.45)] overflow-hidden relative"
        style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
      >
        <div
          aria-hidden="true"
          className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-mint/20 blur-2xl pointer-events-none"
        />
        <div className="flex items-center justify-between gap-2 relative z-10">
          <div className="flex items-center gap-1.5">
            <ShieldCheck size={16} weight="fill" className="text-mint shrink-0" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-mint">
              TrustPass
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider text-white/60">
            Valid 6 Hours
          </span>
        </div>

        <div className="my-auto py-3 relative z-10">
          <p className="font-mono text-[9px] uppercase tracking-widest text-mute">
            Event Pass
          </p>
          <h4 className="font-display text-[22px] leading-[1.05] text-white mt-1">
            {card.title || 'Campus Placement Drive'}
          </h4>
          <p className="text-[11px] text-mint mt-2 font-medium">
            {card.subtitle || '9 of 9 documents ready'}
          </p>

          <div className="mt-3 p-2.5 rounded-[10px] bg-white/5 border border-white/10 flex items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[8px] uppercase tracking-wider text-mute">
                Merkle Root
              </div>
              <div className="font-mono text-[11px] text-white tabular mt-0.5">
                {card.merkleShort || 'a3f9…e71c'}
              </div>
            </div>
            <QrCode size={26} weight="regular" className="text-mint shrink-0" />
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/10 flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-white/70 relative z-10">
          <span>6 Checks Passed</span>
          <span className="text-mint">PIN Locked</span>
        </div>
      </div>
    ) : (
      <div
        className={`w-full h-full rounded-[14px] bg-cream text-ink border border-black/10 flex flex-col justify-between shadow-[0_18px_40px_rgba(0,0,0,0.28)] overflow-hidden ${
          compact ? 'p-2.5' : 'p-3.5'
        }`}
        style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
      >
        {/* Top title + verified dot */}
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <p className="font-mono text-[8px] uppercase tracking-widest text-black/50 truncate">
              {card.subtitle || 'Encrypted Record'}
            </p>
            <h4
              className={`font-sans font-semibold text-ink leading-tight truncate ${
                compact ? 'text-[11px]' : 'text-[13px]'
              }`}
            >
              {card.title}
            </h4>
          </div>
          <span
            className="inline-flex items-center gap-1 shrink-0 font-mono text-[8px] uppercase tracking-wider text-black/75"
            title={card.issuerVerified ? 'Issuer verified' : 'Self declared'}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                card.issuerVerified ? 'bg-emerald-600' : 'bg-amber'
              }`}
            />
            {!compact && (card.issuerVerified ? 'Verified' : 'Self')}
          </span>
        </div>

        {/* Photo / seal block */}
        <div
          className={`rounded-[10px] my-2 flex items-center justify-between px-3 relative overflow-hidden ${
            compact ? 'h-12' : 'h-20'
          }`}
          style={{
            background: `linear-gradient(135deg, ${bgHex}22 0%, ${bgHex}44 100%)`,
            border: `1px solid ${bgHex}35`,
          }}
        >
          <div
            className="w-8 h-10 rounded-[6px] flex items-center justify-center shrink-0"
            style={{ backgroundColor: bgHex }}
          >
            <IdentificationCard size={compact ? 16 : 20} weight="duotone" className="text-white/90" />
          </div>
          <div className="flex-1 pl-2.5 space-y-1.5">
            <div className="h-1.5 w-4/5 rounded-full bg-black/20" />
            <div className="h-1.5 w-3/5 rounded-full bg-black/12" />
            <div className="h-1.5 w-2/3 rounded-full bg-black/12" />
          </div>
          {card.issuerVerified && (
            <CheckCircle
              size={15}
              weight="fill"
              className="text-emerald-700 absolute top-1.5 right-1.5"
            />
          )}
        </div>

        {/* Three structured field lines */}
        <div className={`space-y-1 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
          <div className="flex items-center justify-between gap-2 border-b border-black/8 pb-0.5">
            <span className="font-mono text-[8px] uppercase text-black/45">Holder</span>
            <span className="font-medium text-ink truncate">
              {card.holderName || 'Aarav Sharma'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-b border-black/8 pb-0.5">
            <span className="font-mono text-[8px] uppercase text-black/45">Ref</span>
            <span className="font-mono text-[9px] text-ink/85 tabular truncate">
              {card.idNumber || 'TP-4821-VER'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[8px] uppercase text-black/45">Status</span>
            <span className="font-mono text-[8px] uppercase text-emerald-800">
              {card.issuerVerified ? 'Issuer verified' : 'Self declared'}
            </span>
          </div>
        </div>

        {/* Footer with two stats */}
        <div className="mt-2 pt-1.5 border-t border-black/10 flex items-center justify-between font-mono text-[8px] uppercase tracking-wider text-black/60 tabular">
          <span>{card.statLeft || 'AES-256'}</span>
          <span>{card.statRight || 'SHA-256'}</span>
        </div>
      </div>
    );

    const backFace = (
      <div
        className="w-full h-full rounded-[14px] text-white border border-white/15 p-3.5 flex flex-col justify-between shadow-[0_18px_44px_rgba(0,0,0,0.35)] relative overflow-hidden"
        style={{
          backgroundColor: bgHex,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          transform: showBothSides ? 'rotateY(180deg)' : undefined,
        }}
      >
        {/* Subtle inner architectural frame */}
        <div
          aria-hidden="true"
          className="absolute inset-2 rounded-[10px] border border-white/15 pointer-events-none"
        />

        {/* Top tiny mark */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-1">
            <ShieldCheck size={13} weight="fill" className="text-white/85" />
            <span className="font-mono text-[8px] uppercase tracking-widest text-white/80">
              TrustPass
            </span>
          </div>
          <Fingerprint size={13} className="text-white/50" />
        </div>

        {/* Center geometric cross / plus emblem */}
        <div className="my-auto flex items-center justify-center relative z-10">
          <div className="w-12 h-12 rounded-full border border-white/25 flex items-center justify-center bg-black/10">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 4V20M4 12H20"
                stroke="rgba(255,255,255,0.85)"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="2.25" fill="rgba(255,255,255,0.9)" />
            </svg>
          </div>
        </div>

        {/* Bottom micro label */}
        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-widest text-white/65 relative z-10">
          <span className="truncate max-w-[70%]">{card.title}</span>
          <span>ZKP</span>
        </div>
      </div>
    );

    if (showBothSides) {
      return (
        <div
          ref={ref}
          className={`aspect-[5/7] relative ${className}`}
          style={{ transformStyle: 'preserve-3d', ...style }}
        >
          <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
            {frontFace}
          </div>
          <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
            {backFace}
          </div>
        </div>
      );
    }

    return (
      <div
        ref={ref}
        className={`aspect-[5/7] relative ${className}`}
        style={style}
      >
        {card.face === 'front' ? frontFace : backFace}
      </div>
    );
  }
);

DocCard.displayName = 'DocCard';
