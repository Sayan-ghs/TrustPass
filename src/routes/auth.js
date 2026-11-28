import { Router } from 'express';
import { otpSchema, sendOtp, verifyOtp, verifyOtpSchema } from '../controllers/authController.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/otp', validateBody(otpSchema), sendOtp);
router.post('/verify', validateBody(verifyOtpSchema), asyncHandler(verifyOtp));

export default router;
