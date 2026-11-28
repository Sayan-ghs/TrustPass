import { Router } from 'express';
import {
  demoIssuerOnly,
  getPublicKey,
  signDocument,
  signDocumentSchema
} from '../controllers/issuerController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/public-key', getPublicKey);
router.post(
  '/sign',
  demoIssuerOnly,
  requireAuth,
  requireRole('candidate', 'admin'),
  validateBody(signDocumentSchema),
  asyncHandler(signDocument)
);

export default router;
