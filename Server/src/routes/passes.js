import { Router } from 'express';
import {
  createPass,
  createPassSchema,
  listMyPasses,
  passIdSchema,
  revokePass
} from '../controllers/passesController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth, requireRole('candidate'));
router.post('/', validateBody(createPassSchema), asyncHandler(createPass));
router.get('/mine', asyncHandler(listMyPasses));
router.post(
  '/:id/revoke',
  validateParams(passIdSchema),
  asyncHandler(revokePass)
);

export default router;
