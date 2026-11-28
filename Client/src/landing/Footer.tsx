import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from '@phosphor-icons/react';

/**
 * Quiet editorial footer on cream background with Privacy, Terms, GitHub, and contact links.
 */
export const Footer: React.FC = () => {
  return (
    <footer
      data-light-header="true"
      className="w-full bg-cream text-ink border-t border-black/10 px-5 md:px-10 py-12 pb-24"
    >
      <div className="max-w-[1320px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[9px] bg-ink text-mint flex items-center justify-center">
            <ShieldCheck size={17} weight="fill" />
          </span>
          <div>
            <div className="font-sans font-semibold text-sm text-ink">TrustPass</div>
            <div className="text-xs text-black/55">
              Zero-knowledge event document verification
            </div>
          </div>
        </div>

        <nav
          aria-label="Footer links"
          className="flex flex-wrap items-center gap-6 text-sm text-black/70"
        >
          <a href="#faq" className="hover:text-ink transition-colors">
            Privacy
          </a>
          <a href="#faq" className="hover:text-ink transition-colors">
            Terms
          </a>
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink transition-colors"
          >
            GitHub
          </a>
          <a href="mailto:hello@trustpass.app" className="hover:text-ink transition-colors">
            Contact
          </a>
          <Link to="/signin" className="hover:text-ink transition-colors font-medium text-ink">
            Sign in
          </Link>
        </nav>

        <p className="font-mono text-[11px] uppercase tracking-wider text-black/45">
          © {new Date().getFullYear()} TrustPass
        </p>
      </div>
    </footer>
  );
};
