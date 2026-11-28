import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { AuthSplitShell, OtpInputBoxes } from '../components/AuthSplitShell';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

/**
 * Sign In Page (/signin):
 * Role choice (Student | Event organizer), phone number -> 6-box OTP verification -> role redirect.
 */
export const SignIn: React.FC = () => {
  const [role, setRole] = useState<'student' | 'organizer'>('student');
  const [phone, setPhone] = useState('+91 98765 43210');
  const [step, setStep] = useState<1 | 2>(1);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);

  const { setSession } = useAuth();
  const navigate = useNavigate();

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.requestOtp(phone);
      if (!res.success) {
        toast.error(res.error || 'Could not send OTP');
        return;
      }
      setStep(2);
      toast.success('OTP sent — use demo code 123456');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length < 6) {
      toast.error('Enter all 6 OTP digits');
      return;
    }
    setSubmitting(true);
    try {
      const apiRole: UserRole = role === 'student' ? 'candidate' : 'verifier';
      const res = await api.verifyOtp({ phone, otp, role: apiRole });
      if (!res.success || !res.data) {
        toast.error(res.error || 'Verification failed');
        return;
      }
      setSession(res.data.token, res.data.user);
      toast.success(`Welcome back, ${res.data.user.name}`);
      navigate(res.data.user.role === 'candidate' ? '/student' : '/organizer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-mint">
            Passwordless OTP
          </p>
          <h1 className="font-display text-5xl uppercase tracking-tight text-white mt-2">
            Sign in
          </h1>
          <p className="text-sm text-mute mt-1.5">
            Access your encrypted document vault or organizer verification desk.
          </p>
        </div>

        {/* Role segmented control */}
        <div
          role="tablist"
          aria-label="Account role"
          className="grid grid-cols-2 p-1 rounded-full bg-white/[0.06] border border-white/12"
        >
          <button
            type="button"
            role="tab"
            aria-selected={role === 'student'}
            onClick={() => setRole('student')}
            className={`py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              role === 'student' ? 'bg-white text-ink' : 'text-white/70 hover:text-white'
            }`}
          >
            Student
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === 'organizer'}
            onClick={() => setRole('organizer')}
            className={`py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              role === 'organizer' ? 'bg-amber text-ink' : 'text-white/70 hover:text-white'
            }`}
          >
            Event organizer
          </button>
        </div>

        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label
                htmlFor="signin-phone"
                className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
              >
                Mobile Number
              </label>
              <input
                id="signin-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full h-12 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-white text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-mint transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>{submitting ? 'Sending OTP…' : 'Send 6-digit OTP'}</span>
              <ArrowRight size={16} weight="bold" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
                  Enter OTP sent to {phone}
                </span>
                <button
                  type="button"
                  onClick={() => setOtpDigits(['1', '2', '3', '4', '5', '6'])}
                  className="font-mono text-[11px] text-mint hover:underline cursor-pointer"
                >
                  Fill 123456
                </button>
              </div>
              <OtpInputBoxes value={otpDigits} onChange={setOtpDigits} />
              <p className="text-xs text-mute mt-2">
                Demo code <span className="font-mono text-white">123456</span>
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-mint text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-mint/90 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>{submitting ? 'Verifying…' : 'Verify & Continue'}</span>
              <ArrowRight size={16} weight="bold" />
            </button>

            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full text-xs text-mute hover:text-white cursor-pointer"
            >
              Change phone number
            </button>
          </form>
        )}

        <p className="text-sm text-mute text-center pt-2">
          New to TrustPass?{' '}
          <Link
            to={`/register?role=${role}`}
            className="text-white font-medium hover:text-mint underline underline-offset-4"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
};
