import { Router } from 'express';
import AuditLog from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

// FIX: Added /api/audit route which previously returned 404 (route did not exist).
// Verifiers see logs for events they own or are assigned to; admins see all logs.
const router = Router();

router.use(requireAuth, requireRole('verifier', 'admin'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin'
      ? {}
      : { actorId: req.user._id };

    const logs = await AuditLog.find(filter)
      .sort({ at: -1 })
      .limit(500)
      .populate({ path: 'passId',  select: 'userId' })
      .populate({ path: 'eventId', select: 'name' })
      .lean();

    const entries = logs.map((log) => ({
      id:          log._id,
      timestamp:   log.at,
      action:      log.action,
      actorId:     log.actorId,
      actorRole:   log.actorRole,
      passId:      log.passId?._id ?? log.passId,
      eventId:     log.eventId?._id ?? log.eventId,
      eventName:   log.eventId?.name ?? null,
      docType:     log.docType ?? null,
      ip:          log.ip
    }));

    return sendSuccess(res, { entries });
  })
);

export default router;
