import { Router } from 'express';
import {
  createEvent,
  createEventSchema,
  eventIdSchema,
  getEvent,
  getEventCheckins,
  getReadiness,
  listEvents,
  parseCallLetterSchema,
  parseEventCallLetter
} from '../controllers/eventsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadCallLetter } from '../middleware/uploadCallLetter.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth);
router.post(
  '/',
  requireRole('admin', 'verifier'),
  validateBody(createEventSchema),
  asyncHandler(createEvent)
);
router.get('/', asyncHandler(listEvents));
router.post(
  '/parse',
  requireRole('candidate', 'admin'),
  uploadCallLetter,
  validateBody(parseCallLetterSchema),
  asyncHandler(parseEventCallLetter)
);
router.get(
  '/:id/readiness',
  requireRole('candidate'),
  validateParams(eventIdSchema),
  asyncHandler(getReadiness)
);
router.get(
  '/:id/checkins',
  requireRole('admin', 'verifier'),
  validateParams(eventIdSchema),
  asyncHandler(getEventCheckins)
);
router.get('/:id', validateParams(eventIdSchema), asyncHandler(getEvent));

export default router;
