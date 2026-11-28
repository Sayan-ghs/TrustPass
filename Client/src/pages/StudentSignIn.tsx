import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useAuth } from '../context/AuthContext';

export const StudentSignIn: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { studentLogin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await studentLogin({ email: email.trim(), password });
      toast.success(`Welcome back, ${user.name || 'Student'}`);
      navigate('/student');
    } catch {
      // Handled by api interceptor toast
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-mint">
            Student Portal
          </p>
          <h1 className="font-display text-5xl uppercase tracking-tight text-white mt-2">
            Student Sign in
          </h1>
          <p className="text-sm text-mute mt-1.5">
            Access your encrypted document vault and generate verification passes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="student-signin-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Email Address
            </label>
            <input
              id="student-signin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full h-12 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="student-signin-password"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Password
            </label>
            <input
              id="student-signin-password"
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
            className="w-full h-12 rounded-full bg-mint text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-mint/90 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span>{submitting ? 'Signing in…' : 'Sign in to Vault'}</span>
            <ArrowRight size={16} weight="bold" />
          </button>
        </form>

        <div className="space-y-2 text-sm text-mute text-center pt-2">
          <p>
            New student?{' '}
            <Link
              to="/student/register"
              className="text-white font-medium hover:text-mint underline underline-offset-4"
            >
              Create a student account
            </Link>
          </p>
          <p className="text-xs">
            Are you an event organizer?{' '}
            <Link
              to="/organizer/signin"
              className="text-amber hover:underline underline-offset-4"
            >
              Organizer sign in
            </Link>
          </p>
        </div>
      </div>
    </AuthSplitShell>
  );
};
