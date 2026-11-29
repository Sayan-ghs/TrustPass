import { z } from 'zod';
import CheckIn from '../models/CheckIn.js';
import Document from '../models/Document.js';
import Event from '../models/Event.js';
import EventParticipant from '../models/EventParticipant.js';
import { canAccessEvent } from '../services/eventAccess.js';
import { parseCallLetterPipeline } from '../services/callLetter/index.js';
import { checkVaultMismatches } from '../services/callLetter/mismatchCheck.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

// Unambiguous uppercase alphanumeric charset excluding 0/O/1/I
const ROOM_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(length = 6) {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ROOM_CHARSET[Math.floor(Math.random() * ROOM_CHARSET.length)];
  }
  return out;
}

const objectIdSchema = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID');
const dateSchema = z.string().datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be an ISO date'));
const requiredDocSchema = z.object({
  type: z.string().trim().regex(/^[a-z][a-z0-9_]{1,63}$/),
  mandatory: z.boolean().default(true),
  notes: z.string().trim().max(500).default('')
}).strict();

export const createEventSchema = z.object({
  name: z.string().trim().min(1).max(200),
  date: dateSchema,
  requiredDocs: z.array(requiredDocSchema).min(1).max(100),
  verifierIds: z.array(objectIdSchema).max(100).default([])
}).strict();

export const eventIdSchema = z.object({ id: objectIdSchema });
export const roomIdSchema = z.object({
  roomId: z.string().trim().min(4).max(16)
});
export const parseCallLetterSchema = z.object({}).strict();

export async function createEvent(req, res) {
  const { name, date, requiredDocs, verifierIds } = req.body;
  const assignedVerifiers = new Set(verifierIds);
  if (req.user.role === 'verifier') {
    assignedVerifiers.add(req.user.id);
  }

  // FEATURE: Generate a unique human-shareable Room ID with collision retry.
  let event;
  for (let attempt = 0; attempt < 6; attempt++) {
    const roomId = generateRoomCode(6);
    try {
      event = await Event.create({
        name,
        roomId,
        orgId: req.user._id,
        date: new Date(date),
        requiredDocs,
        verifierIds: [...assignedVerifiers]
      });
      break;
    } catch (err) {
      if (err.code !== 11000 || attempt === 5) throw err;
    }
  }

  return sendSuccess(res, { event }, 201);
}

export async function listEvents(req, res) {
  // FIX: Scope verifier event list to events they own or are assigned to,
  // and scope candidate event list strictly to events they have explicitly joined via Room ID.
  if (req.user?.role === 'candidate') {
    const participations = await EventParticipant.find({ userId: req.user._id })
      .sort({ joinedAt: -1 })
      .lean();
    if (participations.length === 0) {
      return sendSuccess(res, { events: [] });
    }
    const statusByEventId = new Map(
      participations.map((p) => [p.eventId.toString(), { status: p.status, joinedAt: p.joinedAt }])
    );
    const eventIds = participations.map((p) => p.eventId);
    const events = await Event.find({ _id: { $in: eventIds }, status: 'active' })
      .select('name roomId orgId date requiredDocs verifierIds status')
      .sort({ date: 1 })
      .lean();

    return sendSuccess(res, {
      events: events.map((ev) => ({
        ...ev,
        participantStatus: statusByEventId.get(ev._id.toString())?.status || 'joined',
        joinedAt: statusByEventId.get(ev._id.toString())?.joinedAt || null
      }))
    });
  }

  const filter = req.user?.role === 'verifier'
    ? { status: 'active', $or: [{ orgId: req.user._id }, { verifierIds: req.user._id }] }
    : { status: 'active' };

  const events = await Event.find(filter)
    .select('name roomId orgId date requiredDocs verifierIds status')
    .sort({ date: 1 })
    .lean();
  return sendSuccess(res, { events });
}

export async function getEventByRoom(req, res) {
  const roomId = req.params.roomId.trim().toUpperCase();
  const event = await Event.findOne({ roomId })
    .populate({ path: 'orgId', select: 'name' })
    .lean();

  if (!event || event.status !== 'active') {
    return sendError(res, 'Event room not found or closed for joining', 404);
  }

  return sendSuccess(res, {
    event: {
      id: event._id,
      roomId: event.roomId,
      name: event.name,
      organizerName: event.orgId?.name || 'Event Organizer',
      date: event.date,
      requiredDocs: event.requiredDocs,
      status: event.status
    }
  });
}

export async function joinEvent(req, res) {
  const event = await Event.findById(req.params.id).select('_id status').lean();
  if (!event || event.status !== 'active') {
    return sendError(res, 'Event not found or closed for joining', 404);
  }

  const participant = await EventParticipant.findOneAndUpdate(
    { eventId: event._id, userId: req.user._id },
    { $setOnInsert: { eventId: event._id, userId: req.user._id, joinedAt: new Date(), status: 'joined' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();

  return sendSuccess(res, {
    participant: {
      eventId: participant.eventId,
      userId: participant.userId,
      status: participant.status,
      joinedAt: participant.joinedAt
    }
  });
}

export async function parseEventCallLetter(req, res) {
  if (!req.file) {
    return sendError(res, 'Upload a call letter in the file field', 400);
  }

  // FEATURE: Call-letter scan + OCR pipeline (Gemini 4 Hydrogen -> Tesseract OCR -> fallback).
  const result = await parseCallLetterPipeline(req.file.buffer, req.file.mimetype);

  // FIX: Run deterministic vault mismatch check against the authenticated user's DB documents
  // (never cached, since vault documents can change independently of the notice file).
  const vaultDocs = req.user?._id
    ? await Document.find({ userId: req.user._id }).select('type metadata').sort({ createdAt: -1 }).lean()
    : [];
  const problems = checkVaultMismatches({
    requiredDocs: result.requiredDocs,
    event: result.event,
    vaultDocs
  });

  return sendSuccess(res, { ...result, problems });
}

export async function getEvent(req, res) {
  const event = await Event.findById(req.params.id).lean();
  if (!event) {
    return sendError(res, 'Event not found', 404);
  }
  return sendSuccess(res, { event });
}

function normalizedName(name) {
  return name.normalize('NFKC').toLowerCase().replace(/[.\s]/g, '');
}

function normalizedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export async function getReadiness(req, res) {
  const event = await Event.findById(req.params.id).select('date requiredDocs').lean();
  if (!event) {
    return sendError(res, 'Event not found', 404);
  }

  const documents = await Document.find({ userId: req.user._id })
    .select('type trust metadata')
    .sort({ createdAt: -1 })
    .lean();

  const problems = [];
  const problemTypes = new Set();
  const namedDocuments = documents.filter((document) => document.metadata?.name?.trim());
  const distinctNames = new Set(namedDocuments.map((document) => normalizedName(document.metadata.name)));
  if (distinctNames.size > 1) {
    const docTypes = [...new Set(namedDocuments.map((document) => document.type))];
    problems.push({ type: 'name_mismatch', docTypes });
    docTypes.forEach((type) => problemTypes.add(type));
  }

  const documentsWithDob = documents.filter((document) => document.metadata?.dob);
  const distinctDobs = new Set(
    documentsWithDob.map((document) => normalizedDate(document.metadata.dob)).filter(Boolean)
  );
  if (distinctDobs.size > 1) {
    const docTypes = [...new Set(documentsWithDob.map((document) => document.type))];
    problems.push({ type: 'dob_mismatch', docTypes });
    docTypes.forEach((type) => problemTypes.add(type));
  }

  const selectedDocuments = new Map();
  for (const document of documents) {
    const existing = selectedDocuments.get(document.type);
    // FIX: When multiple documents of the same type exist in the vault, prefer issuer-verified
    // over self-declared (and newest within the same trust tier).
    if (!existing || (existing.trust !== 'issuer-verified' && document.trust === 'issuer-verified')) {
      selectedDocuments.set(document.type, document);
    }
  }

  const readiness = event.requiredDocs.map((requiredDoc) => {
    const document = selectedDocuments.get(requiredDoc.type);
    if (!document) {
      return {
        type: requiredDoc.type,
        mandatory: requiredDoc.mandatory,
        notes: requiredDoc.notes,
        status: 'missing',
        source: null
      };
    }

    if (document.metadata?.expiresOn && new Date(document.metadata.expiresOn) < new Date(event.date)) {
      problems.push({ type: 'expired_document', docType: document.type });
      problemTypes.add(document.type);
    }

    if (
      document.type === 'photo'
      && typeof document.metadata?.fileSizeKB === 'number'
      && (document.metadata.fileSizeKB < 20 || document.metadata.fileSizeKB > 200)
    ) {
      problems.push({ type: 'photo_size_out_of_range', docType: document.type });
      problemTypes.add(document.type);
    }

    return {
      type: requiredDoc.type,
      mandatory: requiredDoc.mandatory,
      notes: requiredDoc.notes,
      status: problemTypes.has(requiredDoc.type)
        ? 'problem'
        : document.trust === 'issuer-verified' ? 'ready' : 'self-declared',
      source: document.trust === 'issuer-verified' ? 'digilocker-verified' : 'self-declared'
    };
  });

  const mandatoryDocs = readiness.filter((item) => item.mandatory);
  const readyCount = mandatoryDocs.filter((item) => ['ready', 'self-declared'].includes(item.status)).length;
  const readinessPercentage = mandatoryDocs.length === 0
    ? 100
    : Math.round((readyCount / mandatoryDocs.length) * 100);

  if (readinessPercentage === 100) {
    await EventParticipant.updateOne(
      { eventId: req.params.id, userId: req.user._id, status: 'joined' },
      { $set: { status: 'ready' } }
    );
  }

  return sendSuccess(res, { readiness, readinessPercentage, problems });
}

export async function getEventCheckins(req, res) {
  const event = await Event.findById(req.params.id).select('orgId verifierIds').lean();
  if (!event) {
    return sendError(res, 'Event not found', 404);
  }
  if (!canAccessEvent(req.user, event)) {
    return sendError(res, 'Not assigned to this event', 403);
  }

  const checkins = await CheckIn.find({ eventId: event._id })
    .sort({ createdAt: -1 })
    .populate({
      path: 'passId',
      select: 'userId',
      populate: { path: 'userId', select: 'name' }
    })
    .lean();

  return sendSuccess(res, {
    checkins: checkins.map((checkin) => ({
      id: checkin._id,
      candidateName: checkin.passId?.userId?.name ?? 'Unknown candidate',
      decision: checkin.decision,
      flags: checkin.flags,
      note: checkin.note,
      createdAt: checkin.createdAt
    }))
  });
}
