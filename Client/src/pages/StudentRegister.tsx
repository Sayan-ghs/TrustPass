import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useAuth } from '../context/AuthContext';

export const StudentRegister: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { studentRegister } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    try {
      const user = await studentRegister({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      });
      toast.success(`Account created — welcome, ${user.name}`);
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
            Student Registration
          </p>
          <h1 className="font-display text-5xl uppercase tracking-tight text-white mt-2">
            Join as Student
          </h1>
          <p className="text-sm text-mute mt-1.5">
            Set up your encrypted vault once and reuse it across verification events.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="student-reg-name"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Full Name
            </label>
            <input
              id="student-reg-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="student-reg-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Email Address
            </label>
            <input
              id="student-reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="student-reg-phone"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Mobile Number (Optional)
            </label>
            <input
              id="student-reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full h-11 px-4 rounded-[12px] bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-white/30 focus:border-mint focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="student-reg-password"
              className="block font-mono text-[11px] uppercase tracking-wider text-mute mb-1.5"
            >
              Password (min 8 chars)
            </label>
            <input
              id="student-reg-password"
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
            className="w-full h-12 rounded-full bg-mint text-ink text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-mint/90 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span>{submitting ? 'Creating Account…' : 'Create Student Account'}</span>
            <ArrowRight size={16} weight="bold" />
          </button>
        </form>

        <div className="space-y-2 text-sm text-mute text-center pt-2">
          <p>
            Already registered?{' '}
            <Link
              to="/student/signin"
              className="text-white font-medium hover:text-mint underline underline-offset-4"
            >
              Student sign in
            </Link>
          </p>
          <p className="text-xs">
            Registering as an organizer?{' '}
            <Link
              to="/organizer/register"
              className="text-amber hover:underline underline-offset-4"
            >
              Organizer registration
            </Link>
          </p>
        </div>
      </div>
    </AuthSplitShell>
  );
};
