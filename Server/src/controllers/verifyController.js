import { z } from 'zod';
import CheckIn from '../models/CheckIn.js';
import Document from '../models/Document.js';
import Event from '../models/Event.js';
import Pass from '../models/Pass.js';
import User from '../models/User.js';
import { writeAuditLog } from '../services/audit.js';
import { canAccessEvent } from '../services/eventAccess.js';
import { emitTo } from '../services/socket.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

// FIX: Accept either a 24-char Mongo ObjectId or a 6-digit human-readable shortCode.
const passLookupSchema = z.string().regex(
  /^(?:[a-fA-F0-9]{24}|\d{6})$/,
  'Invalid pass ID or short code'
);

export const verifyPassIdSchema = z.object({ passId: passLookupSchema });
export const decisionSchema = z.object({
  decision: z.enum(['approved', 'flagged', 'rejected']),
  flags: z.array(z.string().trim().min(1).max(200)).max(50).default([]),
  note: z.string().trim().max(2000).default('')
}).strict();

async function findAvailablePass(passIdOrCode) {
  const isObjectId = /^[a-fA-F0-9]{24}$/.test(passIdOrCode);
  const pass = isObjectId
    ? await Pass.findById(passIdOrCode)
    : await Pass.findOne({ shortCode: passIdOrCode });
  if (!pass) {
    return { notFound: true };
  }

  if (pass.revoked || pass.status === 'revoked') {
    return { gone: 'revoked' };
  }

  if (pass.status === 'expired' || pass.expiresAt.getTime() <= Date.now()) {
    if (pass.status !== 'expired') {
      pass.status = 'expired';
      await pass.save();
    }
    return { gone: 'expired' };
  }

  return { pass };
}

export async function getPassForVerification(req, res) {
  const result = await findAvailablePass(req.params.passId);
  if (!result.pass) {
    if (result.gone) {
      return sendError(res, `Pass ${result.gone}`, 410);
    }
    return sendError(res, 'Pass not found', 404);
  }
  const pass = result.pass;

  const event = await Event.findById(pass.eventId).select('name requiredDocs orgId verifierIds').lean();
  if (!event) {
    return sendError(res, 'Event not found', 404);
  }
  if (!canAccessEvent(req.user, event)) {
    return sendError(res, 'Not assigned to this event', 403);
  }

  const hashes = [...new Set(pass.proofs.map((proof) => proof.sha256))];
  const [documents, candidate] = await Promise.all([
    Document.find({
      userId: pass.userId,
      sha256: { $in: hashes }
    }).select('sha256 type trust source issuerSig issuerId').lean(),
    User.findById(pass.userId).select('name verificationStatus').lean()
  ]);
  const documentsByHash = new Map(documents.map((document) => [document.sha256, document]));
  const documentsByType = new Map(documents.map((document) => [document.type, document]));
  const documentTrust = pass.proofs.map((proof) => {
    const document = documentsByHash.get(proof.sha256) || documentsByType.get(proof.docType);
    return {
      docType: proof.docType,
      sha256: proof.sha256,
      trust: document?.trust ?? 'self-declared',
      source: document?.source ?? (document?.trust === 'issuer-verified' ? 'digilocker' : 'upload'),
      issuerSig: document?.issuerSig ?? null,
      issuerId: document?.issuerId ?? null
    };
  });

  await writeAuditLog({
    req,
    action: 'pass_viewed',
    passId: pass._id,
    eventId: pass.eventId
  });
  emitTo(`pass:${pass.id}`, 'pass:viewed', {
    passId: pass.id,
    verifierId: req.user.id,
    viewedAt: new Date().toISOString()
  });

  return sendSuccess(res, {
    passId: pass.id,
    shortCode: pass.shortCode,
    userId: pass.userId,
    candidateName: candidate?.name || 'Candidate',
    candidateVerificationStatus: candidate?.verificationStatus || 'unverified',
    eventId: pass.eventId,
    merkleRoot: pass.merkleRoot,
    proofs: pass.proofs,
    docCiphertexts: pass.docCiphertexts,
    wrappedPassKey: pass.wrappedPassKey,
    salt: pass.salt,
    publicKey: pass.publicKey,
    signature: pass.signature,
    expiresAt: pass.expiresAt,
    documents: documentTrust,
    event: {
      name: event.name,
      requiredDocs: event.requiredDocs
    }
  });
}

export async function recordDecision(req, res) {
  const { decision, flags, note } = req.body;
  const result = await findAvailablePass(req.params.passId);
  if (!result.pass) {
    if (result.gone) {
      return sendError(res, `Pass ${result.gone}`, 410);
    }
    return sendError(res, 'Pass not found', 404);
  }
  const pass = result.pass;

  if (pass.status === 'used') {
    return sendError(res, 'Pass has already been approved', 409);
  }

  const event = await Event.findById(pass.eventId).select('orgId verifierIds').lean();
  if (!event) {
    return sendError(res, 'Event not found', 404);
  }
  if (!canAccessEvent(req.user, event)) {
    return sendError(res, 'Not assigned to this event', 403);
  }

  const checkin = await CheckIn.create({
    passId: pass._id,
    eventId: pass.eventId,
    verifierId: req.user._id,
    decision,
    flags,
    note
  });

  if (decision === 'approved') {
    const updatedPass = await Pass.findOneAndUpdate(
      {
        _id: pass._id,
        revoked: false,
        status: { $nin: ['used', 'expired', 'revoked'] },
        expiresAt: { $gt: new Date() }
      },
      { $set: { status: 'used' } },
      { new: true }
    );
    if (!updatedPass) {
      await CheckIn.deleteOne({ _id: checkin._id });
      return sendError(res, 'Pass is no longer available for approval', 409);
    }
  }

  await writeAuditLog({
    req,
    action: 'decision',
    passId: pass._id,
    eventId: pass.eventId
  });

  const checkinPayload = {
    id: checkin.id,
    passId: pass.id,
    eventId: pass.eventId.toString(),
    verifierId: req.user.id,
    decision: checkin.decision,
    flags: checkin.flags,
    note: checkin.note,
    createdAt: checkin.createdAt
  };
  emitTo(`event:${pass.eventId}`, 'checkin:new', checkinPayload);

  return sendSuccess(res, { checkin: checkinPayload }, 201);
}
