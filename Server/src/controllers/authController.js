import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const otpSchema = z.object({
  phone: z.string().trim().min(1).max(32)
});

export const verifyOtpSchema = z.object({
  phone: z.string().trim().min(1).max(32),
  otp: z.string().min(1).max(32),
  role: z.enum(['candidate', 'verifier', 'admin']).optional()
});

export function sendOtp(req, res) {
  // The demo OTP is returned only through the verification flow, never in this response.
  return sendSuccess(res, { sent: true });
}

export async function verifyOtp(req, res) {
  const { phone, otp, role } = req.body;

  if (otp !== env.MOCK_OTP) {
    return res.status(401).json({ success: false, error: 'Invalid OTP' });
  }

  // Public OTP signup may create candidates only; privileged roles are provisioned out of band.
  if (role && role !== 'candidate') {
    return res.status(403).json({
      success: false,
      error: 'Verifier and admin accounts must be provisioned by an administrator'
    });
  }

  let user = await User.findOne({ phone });
  if (!user) {
    user = await User.create({ phone, role: 'candidate' });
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
