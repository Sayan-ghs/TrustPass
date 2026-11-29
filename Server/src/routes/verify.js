import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  decisionSchema,
  docRequestParamsSchema,
  getPassForVerification,
  recordDecision,
  requestDocumentAccess,
  verifyPassIdSchema
} from '../controllers/verifyController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { sendError } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const accessRequestRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.user?.id || req.ip,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many document access requests. Please wait a minute.', 429)
});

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
router.post(
  '/:passId/documents/:docType/request',
  accessRequestRateLimit,
  validateParams(docRequestParamsSchema),
  asyncHandler(requestDocumentAccess)
);

export default router;
