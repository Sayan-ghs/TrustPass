import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useAuth } from '../context/AuthContext';

export const OrganizerRegister: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { organizerRegister } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (!inviteCode.trim()) {
      toast.error('Organizer invite code is required');
      return;
    }
    setSubmitting(true);
    try {
      const user = await organizerRegister({
        name: name.trim(),
        email: email.trim(),
        password,
        inviteCode: inviteCode.trim(),
        phone: phone.trim() || undefined,
      });
      toast.success(`Organizer console ready — welcome, ${user.name}`);
      navigate('/organizer');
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
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber">
            Organizer Registration
          </p>
          <h1 className="font-display text-5xl uppercase tracking-tight text-white mt-2">
            Register Organizer
          </h1>
          <p className="text-sm text-mute mt-1.5">
            Provision a verifier console for your institution using an organizer invite code.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="org-reg-name"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Full Name / Desk Name
            </label>
            <input
              id="org-reg-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Meera Krishnan"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="org-reg-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Organizer Email
            </label>
            <input
              id="org-reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="desk@organization.edu"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="org-reg-invite"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Invite Code
            </label>
            <input
              id="org-reg-invite"
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Enter organizer invite code"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="org-reg-phone"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Mobile Number (Optional)
            </label>
            <input
              id="org-reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 99001 12233"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="org-reg-password"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Password (min 8 chars)
            </label>
            <input
              id="org-reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-full bg-amber text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-amber/90 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span>{submitting ? 'Creating Console…' : 'Create Organizer Account'}</span>
            <ArrowRight size={16} weight="bold" />
          </button>
        </form>

        <div className="space-y-2 text-sm text-mute text-center pt-2">
          <p>
            Already have an organizer account?{' '}
            <Link
              to="/organizer/signin"
              className="text-white font-medium hover:text-amber underline underline-offset-4"
            >
              Organizer sign in
            </Link>
          </p>
          <p className="text-xs">
            Joining as a student?{' '}
            <Link
              to="/student/register"
              className="text-mint hover:underline underline-offset-4"
            >
              Student registration
            </Link>
          </p>
        </div>
      </div>
    </AuthSplitShell>
  );
};
