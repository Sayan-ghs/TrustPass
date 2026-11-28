import { Router } from 'express';
import {
  decisionSchema,
  getPassForVerification,
  recordDecision,
  verifyPassIdSchema
} from '../controllers/verifyController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth, requireRole('verifier', 'admin'));
router.get(
  '/:passId',
  validateParams(verifyPassIdSchema),
  asyncHandler(getPassForVerification)
);
router.post(
  '/:passId/decision',
  validateParams(verifyPassIdSchema),
  validateBody(decisionSchema),
  asyncHandler(recordDecision)
);

export default router;
