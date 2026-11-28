import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { AuthSplitShell, OtpInputBoxes } from '../components/AuthSplitShell';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

/**
 * Register Page (/register):
 * Segmented control Student | Event organizer, fields: name, phone, email, role -> 6-box OTP.
 */
export const Register: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'organizer' ? 'organizer' : 'student';

  const [role, setRole] = useState<'student' | 'organizer'>(initialRole);
  const [name, setName] = useState(
    initialRole === 'organizer' ? 'Meera Krishnan' : 'Aarav Sharma'
  );
  const [email, setEmail] = useState(
    initialRole === 'organizer' ? 'placement.desk@nit.edu.in' : 'aarav.sharma@nit.edu.in'
  );
  const [phone, setPhone] = useState('+91 98765 43210');
  const [step, setStep] = useState<1 | 2>(1);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);

  const { setSession } = useAuth();
  const navigate = useNavigate();

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      toast.error('Please fill in your name and email');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.requestOtp(phone);
      if (!res.success) {
        toast.error(res.error || 'Could not request OTP');
        return;
      }
      setStep(2);
      toast.success('OTP dispatched — demo code is 123456');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length < 6) {
      toast.error('Enter all 6 OTP digits');
      return;
    }
    setSubmitting(true);
    try {
      const apiRole: UserRole = role === 'student' ? 'candidate' : 'verifier';
      const res = await api.verifyOtp({
        phone,
        otp,
        role: apiRole,
        name,
        email,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || 'OTP verification failed');
        return;
      }
      setSession(res.data.token, res.data.user);
      toast.success('Account verified — vault ready');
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
            Create Your Pass
          </p>
          <h1 className="font-display text-5xl uppercase tracking-tight text-white mt-2">
            Register
          </h1>
          <p className="text-sm text-mute mt-1.5">
            Set up your encrypted vault once or open a verification console for your event.
          </p>
        </div>

        {/* Role Segmented Control */}
        <div
          role="tablist"
          aria-label="Registration role"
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
                htmlFor="reg-name"
                className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
              >
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white focus:border-mint focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
              >
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white focus:border-mint focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
              >
                Mobile Number
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white focus:border-mint focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-white text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-mint transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>{submitting ? 'Sending OTP…' : 'Continue with OTP'}</span>
              <ArrowRight size={16} weight="bold" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-mute">
                  Verify {phone}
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
              <span>{submitting ? 'Creating Account…' : 'Verify & Open Workspace'}</span>
              <ArrowRight size={16} weight="bold" />
            </button>

            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full text-xs text-mute hover:text-white cursor-pointer"
            >
              Edit registration details
            </button>
          </form>
        )}

        <p className="text-sm text-mute text-center pt-2">
          Already registered?{' '}
          <Link
            to="/signin"
            className="text-white font-medium hover:text-mint underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
};
