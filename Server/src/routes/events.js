import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createEvent,
  createEventSchema,
  eventIdSchema,
  getEvent,
  getEventByRoom,
  getEventCheckins,
  getReadiness,
  joinEvent,
  listEvents,
  parseCallLetterSchema,
  parseEventCallLetter,
  roomIdSchema
} from '../controllers/eventsController.js';
import { DOCUMENT_TYPES } from '../config/documentTypes.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadCallLetter } from '../middleware/uploadCallLetter.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// FEATURE: Per-user rate limit of 10 call-letter parses per minute.
const parseRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user?.id || req.ip,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many call letter scans. Please wait a minute.', 429)
});

router.get('/document-types', (req, res) => {
  return sendSuccess(res, { documentTypes: DOCUMENT_TYPES });
});

router.use(requireAuth);
router.post(
  '/',
  requireRole('admin', 'verifier'),
  validateBody(createEventSchema),
  asyncHandler(createEvent)
);
router.get('/', asyncHandler(listEvents));
// FEATURE: Allow both students (candidates) and organizers (verifiers/admins) to parse call letters.
router.post(
  '/parse',
  requireRole('candidate', 'verifier', 'admin'),
  parseRateLimit,
  uploadCallLetter,
  validateBody(parseCallLetterSchema),
  asyncHandler(parseEventCallLetter)
);
const roomLookupRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.user?.id || req.ip,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many room lookups. Please wait a minute.', 429)
});

router.get(
  '/by-room/:roomId',
  requireRole('candidate'),
  roomLookupRateLimit,
  validateParams(roomIdSchema),
  asyncHandler(getEventByRoom)
);
router.post(
  '/:id/join',
  requireRole('candidate'),
  validateParams(eventIdSchema),
  asyncHandler(joinEvent)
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
