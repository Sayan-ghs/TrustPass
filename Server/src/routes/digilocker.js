import { Router } from 'express';
import {
  connectDigilocker,
  disconnectDigilocker,
  getConfig,
  handleCallback,
  importDocsSchema,
  importDocuments,
  listDocuments
} from '../controllers/digilockerController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// FEATURE: DigiLocker routes (candidate only, except OAuth redirect callback).
const router = Router();

router.get('/callback', asyncHandler(handleCallback));

router.use(requireAuth, requireRole('candidate'));
router.get('/config', getConfig);
router.post('/connect', asyncHandler(connectDigilocker));
router.get('/documents', asyncHandler(listDocuments));
router.post('/import', validateBody(importDocsSchema), asyncHandler(importDocuments));
router.post('/disconnect', asyncHandler(disconnectDigilocker));

export default router;
