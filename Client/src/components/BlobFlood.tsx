import React from 'react';

interface BlobFloodProps {
  blobRef: React.RefObject<HTMLDivElement | null>;
  reducedMotion?: boolean;
}

/**
 * Organic wobbly mint (#C9F7DF) flood overlay using SVG feTurbulence + feDisplacementMap.
 * Animated purely via CSS transform scale on `blobRef` (never layout geometry).
 */
export const BlobFlood: React.FC<BlobFloodProps> = ({
  blobRef,
  reducedMotion = false,
}) => {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center"
    >
      <svg className="absolute w-0 h-0" aria-hidden="true">
        <defs>
          <filter id="trustpass-organic-blob" x="-25%" y="-25%" width="150%" height="150%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.018"
              numOctaves="3"
              seed="11"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="28"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div
        ref={blobRef}
        className="w-[440px] h-[440px] rounded-full will-change-transform"
        style={{
          backgroundColor: '#C9F7DF',
          filter: reducedMotion ? 'none' : 'url(#trustpass-organic-blob)',
          transform: reducedMotion ? 'scale(6.5)' : 'scale(0.08)',
          opacity: reducedMotion ? 1 : 0.98,
        }}
      />
    </div>
  );
};
