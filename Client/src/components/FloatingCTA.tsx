import React from 'react';
import { ShieldCheck } from '@phosphor-icons/react';

interface FloatingCTAProps {
  inverted?: boolean;
  onClick: () => void;
}

/**
 * Persistent floating bottom-center frosted pill button with shield icon: "Try the demo".
 */
export const FloatingCTA: React.FC<FloatingCTAProps> = ({
  inverted = false,
  onClick,
}) => {
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
      <button
        type="button"
        onClick={onClick}
        className={`pointer-events-auto inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full backdrop-blur-xl border text-[13px] font-medium whitespace-nowrap transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer shadow-[0_14px_40px_rgba(0,0,0,0.35)] ${
          inverted
            ? 'bg-ink/88 text-white border-black/15 hover:bg-ink'
            : 'bg-white/14 text-white border-white/22 hover:bg-white/20'
        }`}
      >
        <ShieldCheck size={17} weight="fill" className="text-mint shrink-0" />
        <span>Try the demo</span>
      </button>
    </div>
  );
};
