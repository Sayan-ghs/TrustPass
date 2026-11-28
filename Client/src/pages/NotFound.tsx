import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldWarning, ArrowLeft } from '@phosphor-icons/react';

export const NotFound: React.FC = () => {
  return (
    <div className="min-h-screen w-full bg-hud-grid text-white flex flex-col items-center justify-center px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-amber/15 border border-amber/35 text-amber flex items-center justify-center mb-6">
        <ShieldWarning size={28} weight="fill" />
      </div>
      <p className="font-mono text-xs uppercase tracking-[0.24em] text-amber">Error 404</p>
      <h1 className="font-display-hero text-6xl sm:text-8xl text-white mt-3">
        PASS NOT FOUND.
      </h1>
      <p className="text-sm text-mute max-w-md mt-4">
        The route you tried to open does not exist or has expired. Return home to launch TrustPass.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-ink text-sm font-semibold hover:bg-mint transition-colors"
      >
        <ArrowLeft size={16} weight="bold" />
        <span>Return to TrustPass</span>
      </Link>
    </div>
  );
};
