import { Router } from 'express';
import {
  addDocument,
  addDocumentSchema,
  deleteDocument,
  documentIdSchema,
  getDocument,
  getVault,
  updateVaultSchema
} from '../controllers/vaultController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth, requireRole('candidate'));
router.post('/docs', validateBody(addDocumentSchema), asyncHandler(addDocument));
router.get('/docs/:id', validateParams(documentIdSchema), asyncHandler(getDocument));
router.delete(
  '/docs/:id',
  validateParams(documentIdSchema),
  validateBody(updateVaultSchema),
  asyncHandler(deleteDocument)
);
router.get('/', asyncHandler(getVault));

export default router;
