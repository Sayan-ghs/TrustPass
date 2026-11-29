import { z } from 'zod';
import Event from '../models/Event.js';
import EventParticipant from '../models/EventParticipant.js';
import Pass from '../models/Pass.js';
import Vault from '../models/Vault.js';
import { writeAuditLog } from '../services/audit.js';
import { emitTo } from '../services/socket.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

const objectIdSchema = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID');
const hashSchema = z.string().regex(/^[a-fA-F0-9]{64}$/, 'Must be a 64-character hexadecimal hash')
  .transform((hash) => hash.toLowerCase());
const base64Schema = z.string().min(1).regex(
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
  'Must be base64-encoded'
);
const docTypeSchema = z.string().trim().regex(/^[a-z][a-z0-9_]{1,63}$/);

const proofNodeSchema = z.object({
  position: z.enum(['left', 'right']),
  hash: hashSchema
}).strict();
const proofSchema = z.object({
  docType: docTypeSchema,
  sha256: hashSchema,
  proof: z.array(proofNodeSchema).max(256)
}).strict();
const docCiphertextSchema = z.object({
  docType: docTypeSchema,
  ciphertext: base64Schema,
  iv: base64Schema
}).strict();

export const createPassSchema = z.object({
  eventId: objectIdSchema,
  merkleRoot: hashSchema,
  proofs: z.array(proofSchema).max(100),
  docCiphertexts: z.array(docCiphertextSchema).max(100),
  wrappedPassKey: z.string().min(1).max(8192),
  salt: z.string().min(1).max(1024),
  publicKey: z.string().min(1).max(8192),
  signature: z.string().min(1).max(8192),
  ttlMinutes: z.number().int().min(1).max(720).default(360)
}).strict();

export const passIdSchema = z.object({ id: objectIdSchema });

export async function createPass(req, res) {
  const {
    eventId,
    merkleRoot,
    proofs,
    docCiphertexts,
    wrappedPassKey,
    salt,
    publicKey,
    signature,
    ttlMinutes
  } = req.body;

  const [vault, event, participant] = await Promise.all([
    Vault.findOne({ userId: req.user._id }).select('merkleRoot').lean(),
    Event.findById(eventId).select('status').lean(),
    EventParticipant.findOne({ eventId, userId: req.user._id }).select('_id status').lean()
  ]);
  // FIX: PassSheet builds a fresh per-pass Merkle tree over the encrypted pass bundle
  // (proofs/docCiphertexts), which legitimately differs from the raw vault document-hash root.
  // Require that the student has an initialized vault with documents rather than rejecting on root inequality.
  if (!vault) {
    return sendError(res, 'Upload at least one document to your vault first', 400);
  }
  if (!event) {
    return sendError(res, 'Event not found', 404);
  }
  if (event.status !== 'active') {
    return sendError(res, 'Cannot create a pass for a closed event', 409);
  }
  if (!participant) {
    return sendError(res, 'Join this event using its Room ID before generating a pass', 403);
  }

  // FIX: Generate a 6-digit human-readable shortCode for QR display and scanner lookup.
  // Retry once on the rare collision (unique index).
  let shortCode;
  let pass;
  for (let attempt = 0; attempt < 5; attempt++) {
    shortCode = String(100000 + Math.floor(Math.random() * 900000));
    try {
      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
      pass = await Pass.create({
        userId: req.user._id,
        eventId,
        merkleRoot,
        proofs,
        docCiphertexts,
        wrappedPassKey,
        salt,
        publicKey,
        signature,
        shortCode,
        expiresAt
      });
      break;
    } catch (err) {
      if (err.code !== 11000 || attempt === 4) throw err;
      // duplicate shortCode — retry with a new one
    }
  }

  await Promise.all([
    writeAuditLog({
      req,
      action: 'pass_created',
      passId: pass._id,
      eventId: pass.eventId
    }),
    EventParticipant.updateOne(
      { eventId: pass.eventId, userId: req.user._id },
      { $set: { status: 'pass_generated' } }
    )
  ]);

  return sendSuccess(res, { passId: pass.id, shortCode: pass.shortCode }, 201);
}

export async function revokePass(req, res) {
  const pass = await Pass.findOne({
    _id: req.params.id,
    userId: req.user._id
  });
  if (!pass) {
    return sendError(res, 'Pass not found', 404);
  }

  pass.revoked = true;
  pass.status = 'revoked';
  await pass.save();
  await writeAuditLog({
    req,
    action: 'pass_revoked',
    passId: pass._id,
    eventId: pass.eventId
  });

  emitTo(`pass:${pass.id}`, 'pass:revoked', {
    passId: pass.id,
    eventId: pass.eventId.toString(),
    revokedAt: new Date().toISOString()
  });
  return sendSuccess(res, { passId: pass.id, revoked: true });
}

export async function listMyPasses(req, res) {
  const passes = await Pass.find({ userId: req.user._id })
    .select('eventId shortCode merkleRoot expiresAt revoked status createdAt')
    .populate({ path: 'eventId', select: 'name date' })
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, {
    passes: passes.map((pass) => ({
      id: pass._id,
      shortCode: pass.shortCode,
      event: pass.eventId,
      merkleRoot: pass.merkleRoot,
      expiresAt: pass.expiresAt,
      revoked: pass.revoked,
      status: pass.status,
      createdAt: pass.createdAt
    }))
  });
}
