import { Router } from 'express';
import { createLinkCode } from '../../bot/services/telegramLink.js';
import { computeVerificationStatus } from '../config/verification.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import User from '../models/User.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// FEATURE: User verification status & one-time onboarding endpoints.
const router = Router();

router.use(requireAuth);

router.get(
  '/me/verification-status',
  asyncHandler(async (req, res) => {
    const result = await computeVerificationStatus(req.user._id);
    return sendSuccess(res, result);
  })
);

router.post(
  '/me/onboarding-seen',
  asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(req.user._id, { $set: { onboardingSeen: true } });
    return sendSuccess(res, { onboardingSeen: true });
  })
);

// FIX: Generate a 10-minute one-time 6-character code for linking Telegram chatId -> userId.
router.post(
  '/me/telegram-link-code',
  requireRole('candidate'),
  asyncHandler(async (req, res) => {
    const result = await createLinkCode(req.user._id);
    return sendSuccess(res, result, 201);
  })
);

export default router;
