import { Router } from 'express';
import {
  // FIX: New password-based auth endpoints replace the OTP-only flow.
  studentRegisterSchema,
  studentLoginSchema,
  organizerRegisterSchema,
  organizerLoginSchema,
  studentRegister,
  studentLogin,
  organizerRegister,
  organizerLogin,
  getMe,
  // Legacy OTP routes kept for backward-compat with any existing OTP-seeded accounts.
  otpSchema,
  verifyOtpSchema,
  sendOtp,
  verifyOtp
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// ── Password-based student auth ───────────────────────────────────────────────
router.post('/student/register', validateBody(studentRegisterSchema), asyncHandler(studentRegister));
router.post('/student/login',    validateBody(studentLoginSchema),    asyncHandler(studentLogin));

// ── Password-based organizer auth ─────────────────────────────────────────────
router.post('/organizer/register', validateBody(organizerRegisterSchema), asyncHandler(organizerRegister));
router.post('/organizer/login',    validateBody(organizerLoginSchema),    asyncHandler(organizerLogin));

// ── Shared /me endpoint ───────────────────────────────────────────────────────
router.get('/me', requireAuth, asyncHandler(getMe));

// ── Legacy OTP endpoints (kept for backward-compat) ───────────────────────────
router.post('/otp',    validateBody(otpSchema),          sendOtp);
router.post('/verify', validateBody(verifyOtpSchema),    asyncHandler(verifyOtp));

export default router;
