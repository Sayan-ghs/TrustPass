import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

// ── Schemas ──────────────────────────────────────────────────────────────────

const phoneSchema = z
  .string()
  .trim()
  .max(32)
  .optional()
  .transform((val) => (val ? val : undefined));

export const studentRegisterSchema = z.object({
  name:     z.string().trim().min(1).max(200),
  email:    z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
  phone:    phoneSchema
}).strict();

export const studentLoginSchema = z.object({
  email:    z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128)
}).strict();

export const organizerRegisterSchema = z.object({
  name:       z.string().trim().min(1).max(200),
  email:      z.string().trim().toLowerCase().email().max(254),
  password:   z.string().min(8).max(128),
  inviteCode: z.string().min(1).max(128),
  phone:      phoneSchema
}).strict();

export const organizerLoginSchema = z.object({
  email:    z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128)
}).strict();

// ── Helpers ───────────────────────────────────────────────────────────────────

function issueToken(user) {
  return jwt.sign(
    { role: user.role },
    env.JWT_SECRET,
    { subject: user.id, expiresIn: env.JWT_EXPIRES_IN }
  );
}

function userPayload(user) {
  return {
    id:                 user.id,
    name:               user.name,
    email:              user.email,
    phone:              user.phone,
    role:               user.role,
    publicKey:          user.publicKey,
    verificationStatus: user.verificationStatus || 'unverified',
    onboardingSeen:     Boolean(user.onboardingSeen),
    verifiedAt:         user.verifiedAt || null
  };
}

// ── Student endpoints ─────────────────────────────────────────────────────────

export async function studentRegister(req, res) {
  const { name, email, password, phone } = req.body;

  // FIX: Block duplicate emails with a friendly error rather than a 500 from the unique index.
  const existing = await User.findOne({ email });
  if (existing) {
    return sendError(res, 'An account with this email already exists', 409);
  }

  // FIX: Hash password with bcrypt before persisting; never store plain text.
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    email,
    passwordHash,
    ...(phone ? { phone } : {}),
    role: 'candidate'
  });
  const token = issueToken(user);
  return sendSuccess(res, { token, user: userPayload(user) }, 201);
}

export async function studentLogin(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (!user || user.role !== 'candidate') {
    // FIX: Return 401 (not 403) for unrecognised email or wrong role, so the client
    // treats it as an authentication failure, not a permissions error.
    return sendError(res, 'Invalid email or password', 401);
  }

  if (!user.passwordHash) {
    // FIX: Accounts seeded via OTP have no password; guide them to set one.
    return sendError(res, 'This account was created with OTP. Please register again with a password.', 401);
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return sendError(res, 'Invalid email or password', 401);
  }

  const token = issueToken(user);
  return sendSuccess(res, { token, user: userPayload(user) });
}

// ── Organizer endpoints ───────────────────────────────────────────────────────

export async function organizerRegister(req, res) {
  const { name, email, password, inviteCode, phone } = req.body;

  // FIX: Validate invite code from env; prevents public self-registration as verifier.
  if (!env.ORGANIZER_INVITE_CODE || inviteCode !== env.ORGANIZER_INVITE_CODE) {
    return sendError(res, 'Invalid invite code', 403);
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return sendError(res, 'An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash, phone, role: 'verifier' });
  const token = issueToken(user);
  return sendSuccess(res, { token, user: userPayload(user) }, 201);
}

export async function organizerLogin(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  // FIX: Both verifier and admin may log in through the organizer portal.
  if (!user || !['verifier', 'admin'].includes(user.role)) {
    return sendError(res, 'Invalid email or password', 401);
  }

  if (!user.passwordHash) {
    return sendError(res, 'This account was created with OTP. Please register again with a password.', 401);
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return sendError(res, 'Invalid email or password', 401);
  }

  const token = issueToken(user);
  return sendSuccess(res, { token, user: userPayload(user) });
}

// ── /me endpoint ──────────────────────────────────────────────────────────────

export async function getMe(req, res) {
  // FIX: Returns fresh user data from DB so the client always has the current name/role.
  return sendSuccess(res, { user: userPayload(req.user) });
}

// ── Legacy OTP endpoints (kept for backward-compat; always returns sent:true) ─

export const otpSchema = z.object({
  phone: z.string().trim().min(1).max(32)
});

export const verifyOtpSchema = z.object({
  phone: z.string().trim().min(1).max(32),
  otp:   z.string().min(1).max(32),
  role:  z.enum(['candidate', 'verifier', 'admin']).optional(),
  name:  z.string().trim().min(1).max(200).optional(),
  email: z.string().trim().email().max(254).optional()
});

export function sendOtp(req, res) {
  return sendSuccess(res, { sent: true });
}

export async function verifyOtp(req, res) {
  const { phone, otp, role, name, email } = req.body;

  if (otp !== env.MOCK_OTP) {
    return sendError(res, 'Invalid OTP', 401);
  }

  let user = await User.findOne({ phone });
  if (user && role && role !== user.role) {
    return sendError(res, 'Selected role does not match this account', 403);
  }

  if (!user && role && role !== 'candidate') {
    return sendError(
      res,
      'Verifier and admin accounts must be provisioned by an administrator',
      403
    );
  }

  if (!user) {
    user = await User.create({ phone, role: 'candidate', name, email });
  }

  const token = issueToken(user);
  return sendSuccess(res, { token, user: userPayload(user) });
}
