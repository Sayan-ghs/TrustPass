import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from '@phosphor-icons/react';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { DocCard, type DocCardSpec } from './DocCard';

const AUTH_STACK_CARDS: Array<{
  card: DocCardSpec;
  top: string;
  left: string;
  rot: number;
  z: number;
}> = [
  {
    card: {
      id: 'as-1',
      title: 'Aadhaar Card',
      subtitle: 'UIDAI DigiLocker',
      color: 'slate',
      face: 'front',
      issuerVerified: true,
      holderName: 'Aarav Sharma',
      idNumber: 'XXXX-4821',
    },
    top: '16%',
    left: '16%',
    rot: -12,
    z: 10,
  },
  {
    card: {
      id: 'as-2',
      title: 'PAN Card',
      subtitle: 'Income Tax Dept',
      color: 'teal',
      face: 'back',
    },
    top: '22%',
    left: '56%',
    rot: 14,
    z: 5,
  },
  {
    card: {
      id: 'as-3',
      title: 'Campus Placement Drive',
      subtitle: '9 of 9 docs ready',
      color: 'graphite',
      face: 'front',
      variant: 'trustpass',
      merkleShort: 'a3f9…e71c',
    },
    top: '36%',
    left: '34%',
    rot: -2,
    z: 30,
  },
  {
    card: {
      id: 'as-4',
      title: 'Class 12 Marksheet',
      subtitle: 'CBSE Repo',
      color: 'violet',
      face: 'front',
      issuerVerified: true,
      holderName: 'Aarav Sharma',
      idNumber: 'CBSE-41907',
    },
    top: '58%',
    left: '14%',
    rot: -9,
    z: 15,
  },
  {
    card: {
      id: 'as-5',
      title: 'Call Letter',
      subtitle: 'Placement Cell',
      color: 'mustard',
      face: 'back',
    },
    top: '60%',
    left: '58%',
    rot: 11,
    z: 12,
  },
];

interface AuthSplitShellProps {
  children: React.ReactNode;
}

/**
 * Split-screen authentication shell:
 * Left: dark stage with 5 gently floating DocCards.
 * Right: focused OTP authentication form.
 */
export const AuthSplitShell: React.FC<AuthSplitShellProps> = ({ children }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!stageRef.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.auth-float-card');
      cards.forEach((el, i) => {
        gsap.to(el, {
          y: i % 2 === 0 ? -12 : 12,
          rotateZ: `+=${i % 2 === 0 ? 2 : -2}`,
          duration: 5.5 + i * 0.7,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });
    }, stageRef);
    return () => ctx.revert();
  }, []);

  return (
    <div className="min-h-screen w-full bg-ink text-white grid grid-cols-1 lg:grid-cols-2">
      {/* Left Ambient Floating Card Stack */}
      <div
        ref={stageRef}
        className="hidden lg:flex flex-col justify-between p-10 bg-hud-grid border-r border-white/10 relative overflow-hidden"
      >
        <Link to="/" className="inline-flex items-center gap-2.5 z-20 w-fit">
          <span className="w-8 h-8 rounded-[10px] bg-white/10 border border-white/15 text-mint flex items-center justify-center">
            <ShieldCheck size={18} weight="fill" />
          </span>
          <span className="font-sans font-semibold text-base tracking-tight">TrustPass</span>
        </Link>

        <div className="relative flex-1 my-6" style={{ perspective: '1200px' }}>
          {AUTH_STACK_CARDS.map((item) => (
            <div
              key={item.card.id}
              className="auth-float-card absolute w-[178px] will-change-transform"
              style={{
                top: item.top,
                left: item.left,
                zIndex: item.z,
                transform: `rotate(${item.rot}deg)`,
              }}
            >
              <DocCard card={item.card} compact={item.card.variant !== 'trustpass'} />
            </div>
          ))}
        </div>

        <div className="z-20 space-y-2 max-w-md">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-mint">
            Zero-Knowledge Vault
          </p>
          <p className="text-sm text-white/70 leading-relaxed">
            Your files are hashed and AES-256 encrypted directly inside your browser. Only ciphertext, Merkle roots, and audit logs ever touch the network.
          </p>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-between p-6 sm:p-10 md:p-14 bg-[#08080A]">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-white/65 hover:text-white transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to TrustPass</span>
          </Link>
          <span className="lg:hidden inline-flex items-center gap-1.5 text-sm font-semibold">
            <ShieldCheck size={17} weight="fill" className="text-mint" />
            TrustPass
          </span>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-10">{children}</div>

        <p className="font-mono text-[10px] uppercase tracking-widest text-white/35 text-center">
          Demo OTP Code: 123456 · Web Crypto Active
        </p>
      </div>
    </div>
  );
};

interface OtpInputBoxesProps {
  value: string[];
  onChange: (next: string[]) => void;
}

/**
 * Six separate OTP boxes with auto-advance, backspace navigation, and clipboard paste support.
 */
export const OtpInputBoxes: React.FC<OtpInputBoxesProps> = ({ value, onChange }) => {
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  const handleDigit = (idx: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      const copy = [...value];
      copy[idx] = '';
      onChange(copy);
      return;
    }

    // Paste or multi-digit fill
    if (digits.length > 1) {
      const copy = [...value];
      for (let i = 0; i < 6; i++) {
        copy[i] = digits[i] || copy[i] || '';
      }
      onChange(copy);
      const focusIdx = Math.min(5, digits.length - 1);
      refs.current[focusIdx]?.focus();
      return;
    }

    const copy = [...value];
    copy[idx] = digits[0];
    onChange(copy);
    if (idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-6 gap-2.5">
      {value.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          aria-label={`OTP digit ${idx + 1}`}
          maxLength={6}
          value={digit}
          onChange={(e) => handleDigit(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
            if (pasted) {
              e.preventDefault();
              handleDigit(0, pasted);
            }
          }}
          className="h-13 rounded-[12px] bg-white/[0.05] border border-white/18 text-center font-mono text-xl font-bold text-white focus:border-mint focus:outline-none tabular"
        />
      ))}
    </div>
  );
};
