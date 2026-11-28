import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck, LockKey } from '@phosphor-icons/react';

export type PhoneScreenTheme = 'light' | 'mono' | 'dark';

interface PassScreenProps {
  theme?: PhoneScreenTheme;
  eventName?: string;
  shortCode?: string;
  qrValue?: string;
  initialSeconds?: number;
  docsLabel?: string;
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

/**
 * Pass screen UI rendered live inside Phone3D across landing scenes 3 and 6.
 * Supports light, monochrome CRT green (#9BB58A), and dark mint themes.
 */
export const PassScreen: React.FC<PassScreenProps> = ({
  theme = 'light',
  eventName = 'Campus Placement Drive',
  shortCode = '842 916',
  qrValue = 'trustpass://verify/842916?root=a3f9e71c',
  initialSeconds = 5 * 3600 + 59 * 60 + 41,
  docsLabel = '9 of 9 docs committed',
}) => {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : initialSeconds));
    }, 1000);
    return () => window.clearInterval(id);
  }, [initialSeconds]);

  const themeStyles: Record<
    PhoneScreenTheme,
    {
      bg: string;
      text: string;
      muted: string;
      cardBg: string;
      qrFg: string;
      qrBg: string;
      badgeBg: string;
      badgeText: string;
    }
  > = {
    light: {
      bg: 'bg-[#F8FAF8]',
      text: 'text-[#0B0B0C]',
      muted: 'text-black/55',
      cardBg: 'bg-white border border-black/10',
      qrFg: '#0B0B0C',
      qrBg: '#FFFFFF',
      badgeBg: 'bg-[#C9F7DF] border border-emerald-700/20',
      badgeText: 'text-emerald-950',
    },
    mono: {
      bg: 'bg-[#9BB58A]',
      text: 'text-[#142010]',
      muted: 'text-[#142010]/70',
      cardBg: 'bg-[#8FA97E] border border-[#142010]/30',
      qrFg: '#142010',
      qrBg: '#9BB58A',
      badgeBg: 'bg-[#142010]',
      badgeText: 'text-[#9BB58A]',
    },
    dark: {
      bg: 'bg-[#0B0B0C]',
      text: 'text-[#7CF0B4]',
      muted: 'text-white/55',
      cardBg: 'bg-white/[0.04] border border-mint/25',
      qrFg: '#7CF0B4',
      qrBg: '#0B0B0C',
      badgeBg: 'bg-mint/15 border border-mint/35',
      badgeText: 'text-mint',
    },
  };

  const t = themeStyles[theme];

  return (
    <div
      className={`w-full h-full ${t.bg} ${t.text} pt-9 pb-4 px-4 flex flex-col justify-between select-none transition-colors duration-150 ${
        theme === 'mono' ? 'font-mono' : 'font-sans'
      }`}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <ShieldCheck size={15} weight="fill" />
          <span className="text-[11px] font-semibold tracking-tight">TrustPass</span>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[8px] font-mono uppercase tracking-wider font-medium ${t.badgeBg} ${t.badgeText}`}
        >
          Pass active
        </span>
      </div>

      {/* Event Name */}
      <div className="text-center mt-2">
        <p className={`text-[8px] font-mono uppercase tracking-widest ${t.muted}`}>
          Verified Event Pass
        </p>
        <h3 className="text-[14px] font-semibold leading-tight mt-0.5 px-1 truncate">
          {eventName}
        </h3>
        <p className={`text-[9px] mt-0.5 ${t.muted}`}>{docsLabel}</p>
      </div>

      {/* QR Container */}
      <div className={`mx-auto my-2 p-2.5 rounded-[16px] ${t.cardBg} shadow-sm`}>
        <QRCodeSVG
          value={qrValue}
          size={128}
          fgColor={t.qrFg}
          bgColor={t.qrBg}
          level="M"
        />
      </div>

      {/* Short Code + Countdown */}
      <div className={`rounded-[14px] p-2.5 ${t.cardBg}`}>
        <div className="flex items-center justify-between">
          <div>
            <div className={`text-[8px] font-mono uppercase tracking-wider ${t.muted}`}>
              Short Code
            </div>
            <div className="font-mono text-[15px] font-semibold tracking-widest tabular mt-0.5">
              {shortCode}
            </div>
          </div>
          <div className="text-right">
            <div className={`text-[8px] font-mono uppercase tracking-wider ${t.muted}`}>
              Expires in
            </div>
            <div className="font-hud text-[14px] font-bold tracking-wider tabular mt-0.5">
              {formatClock(secondsLeft)}
            </div>
          </div>
        </div>
        <div className={`mt-2 pt-1.5 border-t border-current/10 flex items-center justify-between text-[8px] font-mono uppercase tracking-wider ${t.muted}`}>
          <span className="inline-flex items-center gap-1">
            <LockKey size={10} weight="fill" /> PIN Protected
          </span>
          <span>Root a3f9…e71c</span>
        </div>
      </div>
    </div>
  );
};
