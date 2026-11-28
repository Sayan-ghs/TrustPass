import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useAuth } from '../context/AuthContext';

/**
 * Register Page (/register):
 * Segmented control Student | Event organizer, fields: name, email, password, (inviteCode for organizer), optional phone.
 */
export const Register: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'organizer' ? 'organizer' : 'student';

  const [role, setRole] = useState<'student' | 'organizer'>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { studentRegister, organizerRegister } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      toast.error('Please fill in your name and email');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (role === 'organizer' && !inviteCode.trim()) {
      toast.error('Organizer invite code is required');
      return;
    }

    setSubmitting(true);
    try {
      const user =
        role === 'student'
          ? await studentRegister({
              name: name.trim(),
              email: email.trim(),
              password,
              phone: phone.trim() || undefined,
            })
          : await organizerRegister({
              name: name.trim(),
              email: email.trim(),
              password,
              inviteCode: inviteCode.trim(),
              phone: phone.trim() || undefined,
            });
      toast.success(`Account created — welcome, ${user.name}`);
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

        <form onSubmit={handleSubmit} className="space-y-4">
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
              placeholder={role === 'organizer' ? 'Meera Krishnan' : 'Your full name'}
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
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
              placeholder={role === 'organizer' ? 'desk@organization.edu' : 'you@university.edu'}
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          {role === 'organizer' && (
            <div>
              <label
                htmlFor="reg-invite"
                className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
              >
                Organizer Invite Code
              </label>
              <input
                id="reg-invite"
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Enter invite code"
                className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="reg-phone"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Mobile Number (Optional)
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Password (min 8 chars)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full h-12 rounded-full text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer ${
              role === 'organizer' ? 'bg-amber hover:bg-amber/90' : 'bg-mint hover:bg-mint/90'
            }`}
          >
            <span>{submitting ? 'Creating Account…' : 'Create Account'}</span>
            <ArrowRight size={16} weight="bold" />
          </button>
        </form>

        <p className="text-sm text-mute text-center pt-2">
          Already registered?{' '}
          <Link
            to={`/signin?role=${role}`}
            className="text-white font-medium hover:text-mint underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
};
