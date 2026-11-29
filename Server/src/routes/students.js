import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import DocumentAccessRequest from '../models/DocumentAccessRequest.js';
import EventParticipant from '../models/EventParticipant.js';
import Notification from '../models/Notification.js';
import { emitTo } from '../services/socket.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// FEATURE: Student access-request queue, approval notifications, and event history endpoints.
const router = Router();

const objectIdParam = z.object({
  id: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID')
});

const respondSchema = z.object({
  grant: z.boolean()
}).strict();

router.use(requireAuth, requireRole('candidate'));

router.get(
  '/me/access-requests',
  asyncHandler(async (req, res) => {
    const requests = await DocumentAccessRequest.find({
      candidateId: req.user._id,
      status: 'pending'
    })
      .sort({ requestedAt: -1 })
      .populate({ path: 'eventId', select: 'name' })
      .populate({ path: 'requestedBy', select: 'name email' })
      .lean();

    return sendSuccess(res, {
      requests: requests.map((r) => ({
        id: r._id,
        passId: r.passId,
        eventId: r.eventId?._id ?? r.eventId,
        eventName: r.eventId?.name || 'Verification Event',
        documentType: r.documentType,
        organizerName: r.requestedBy?.name || 'Organizer',
        status: r.status,
        requestedAt: r.requestedAt
      }))
    });
  })
);

router.post(
  '/me/access-requests/:id/respond',
  validateParams(objectIdParam),
  validateBody(respondSchema),
  asyncHandler(async (req, res) => {
    const docReq = await DocumentAccessRequest.findOne({
      _id: req.params.id,
      candidateId: req.user._id
    });
    if (!docReq) {
      return sendError(res, 'Access request not found', 404);
    }

    const nextStatus = req.body.grant ? 'granted' : 'denied';
    docReq.status = nextStatus;
    docReq.respondedAt = new Date();
    await docReq.save();

    const eventName = req.body.grant ? 'access:granted' : 'access:denied';
    emitTo(`pass:${docReq.passId}`, eventName, {
      requestId: docReq.id,
      passId: docReq.passId.toString(),
      documentType: docReq.documentType,
      status: nextStatus,
      respondedAt: docReq.respondedAt
    });

    return sendSuccess(res, {
      request: {
        id: docReq.id,
        status: docReq.status,
        respondedAt: docReq.respondedAt
      }
    });
  })
);

router.get(
  '/me/notifications',
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return sendSuccess(res, {
      notifications: notifications.map((n) => ({
        id: n._id,
        type: n.type,
        eventId: n.eventId,
        eventName: n.eventName,
        message: n.message,
        read: n.read,
        createdAt: n.createdAt
      }))
    });
  })
);

router.post(
  '/me/notifications/:id/read',
  validateParams(objectIdParam),
  asyncHandler(async (req, res) => {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { read: true } },
      { new: true }
    );
    if (!updated) {
      return sendError(res, 'Notification not found', 404);
    }
    return sendSuccess(res, { id: updated.id, read: true });
  })
);

router.get(
  '/me/history',
  asyncHandler(async (req, res) => {
    const history = await EventParticipant.find({ userId: req.user._id })
      .sort({ joinedAt: -1 })
      .populate({ path: 'eventId', select: 'name date roomId' })
      .lean();

    return sendSuccess(res, {
      history: history
        .filter((h) => h.eventId)
        .map((h) => ({
          id: h._id,
          eventId: h.eventId._id,
          eventName: h.eventId.name,
          eventDate: h.eventId.date,
          roomId: h.eventId.roomId,
          status: h.status,
          joinedAt: h.joinedAt
        }))
    });
  })
);

export default router;
