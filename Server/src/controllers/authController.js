import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

export const otpSchema = z.object({
  phone: z.string().trim().min(1).max(32)
});

export const verifyOtpSchema = z.object({
  phone: z.string().trim().min(1).max(32),
  otp: z.string().min(1).max(32),
  role: z.enum(['candidate', 'verifier', 'admin']).optional(),
  name: z.string().trim().min(1).max(200).optional(),
  email: z.string().trim().email().max(254).optional()
});

export function sendOtp(req, res) {
  // The demo OTP is returned only through the verification flow, never in this response.
  return sendSuccess(res, { sent: true });
}

export async function verifyOtp(req, res) {
  const { phone, otp, role, name, email } = req.body;

  if (otp !== env.MOCK_OTP) {
    return sendError(res, 'Invalid OTP', 401);
  }

  let user = await User.findOne({ phone });
  if (user && role && role !== user.role) {
    // FIX: Accept a selected role only when it matches the OTP-verified account.
    return sendError(res, 'Selected role does not match this account', 403);
  }

  // FIX: Keep public OTP signup limited to candidates; privileged accounts remain provisioned.
  if (!user && role && role !== 'candidate') {
    return sendError(
      res,
      'Verifier and admin accounts must be provisioned by an administrator',
      403
    );
  }

  if (!user) {
    // FIX: Persist profile fields submitted during candidate OTP registration.
    user = await User.create({ phone, role: 'candidate', name, email });
  }

  const token = jwt.sign(
    { role: user.role },
    env.JWT_SECRET,
    { subject: user.id, expiresIn: env.JWT_EXPIRES_IN }
  );

  return sendSuccess(res, {
    token,
    user: {
      id: user.id,
      phone: user.phone,
      email: user.email,
      name: user.name,
      role: user.role,
      publicKey: user.publicKey
    }
  });
}
