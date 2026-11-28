import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useAuth } from '../context/AuthContext';

/**
 * Sign In Page (/signin):
 * Role choice (Student | Event organizer), email + password -> role redirect.
 */
export const SignIn: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'organizer' ? 'organizer' : 'student';

  const [role, setRole] = useState<'student' | 'organizer'>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { studentLogin, organizerLogin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user =
        role === 'student'
          ? await studentLogin({ email: email.trim(), password })
          : await organizerLogin({ email: email.trim(), password });
      toast.success(`Welcome back, ${user.name || 'User'}`);
      navigate(user.role === 'candidate' ? '/student' : '/organizer');
    } catch {
      // The shared API client reports request errors through its toast interceptor.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-mint">
            Encrypted Access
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="signin-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Email Address
            </label>
            <input
              id="signin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === 'organizer' ? 'desk@organization.edu' : 'you@university.edu'}
              className="w-full h-12 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="signin-password"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Password
            </label>
            <input
              id="signin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full h-12 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full h-12 rounded-full text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer ${
              role === 'organizer' ? 'bg-amber hover:bg-amber/90' : 'bg-mint hover:bg-mint/90'
            }`}
          >
            <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
            <ArrowRight size={16} weight="bold" />
          </button>
        </form>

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
