import { DOCUMENT_TYPES } from '../../src/config/documentTypes.js';
import {
  getEventByRoom,
  getReadiness,
  joinEvent
} from '../../src/controllers/eventsController.js';
import { createPass, createPassSchema } from '../../src/controllers/passesController.js';
import { addDocument } from '../../src/controllers/vaultController.js';
import Document from '../../src/models/Document.js';
import EventParticipant from '../../src/models/EventParticipant.js';
import Pass from '../../src/models/Pass.js';
import {
  buildMerkle,
  encryptAesGcm,
  generatePassKey,
  sha256Hex,
  signPass,
  wrapKey
} from './cryptoCompat.js';

const DOC_LABEL_MAP = new Map(DOCUMENT_TYPES.map((d) => [d.slug, d.label]));

export function getDocLabel(slug) {
  return DOC_LABEL_MAP.get(slug) || String(slug).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Invoke an existing Express controller directly in-process so the Telegram bot
 * reuses the exact same validation, database writes, audit logging, and readiness logic
 * without duplicating business rules or adding an extra HTTP hop.
 */
export async function invokeController(controllerFn, { user, params = {}, body = {} }) {
  let statusCode = 200;
  let payload = null;

  const req = {
    user,
    params,
    body,
    ip: 'telegram-bot',
    app: { get: () => null }
  };

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      payload = data;
      return this;
    }
  };

  await controllerFn(req, res);
  return {
    status: statusCode,
    success: Boolean(payload?.success),
    data: payload?.data ?? null,
    error: payload?.error ?? null
  };
}

export async function lookupEventByRoomCode(user, roomCode) {
  return invokeController(getEventByRoom, {
    user,
    params: { roomId: String(roomCode || '').trim().toUpperCase() }
  });
}

export async function joinEventById(user, eventId) {
  return invokeController(joinEvent, {
    user,
    params: { id: String(eventId) }
  });
}

export async function fetchEventReadiness(user, eventId) {
  return invokeController(getReadiness, {
    user,
    params: { id: String(eventId) }
  });
}

export async function saveVaultDocument(user, payload) {
  return invokeController(addDocument, {
    user,
    body: payload
  });
}

export async function generatePassForEvent({ user, eventId, pin, ttlMinutes = 360 }) {
  const docs = await Document.find({ userId: user._id })
    .select('type sha256 trust metadata createdAt')
    .sort({ createdAt: -1 })
    .lean();

  if (docs.length === 0) {
    return { success: false, status: 400, error: 'Upload at least one document to your vault first' };
  }

  const passKey = await generatePassKey();
  const docCiphertexts = [];
  const leafHashes = [];

  for (const doc of docs) {
    const meta = doc.metadata || {};
    const canonicalDoc = JSON.stringify({
      title: getDocLabel(doc.type),
      type: doc.type,
      holderName: meta.holderName || user.name || '',
      idNumber: meta.idNumber || '',
      issuer: meta.issuer || (doc.trust === 'issuer-verified' ? 'DigiLocker' : 'Self uploaded'),
      issueDate: meta.issueDate || '',
      previewSummary: meta.previewSummary || ''
    });

    const leaf = await sha256Hex(canonicalDoc);
    const enc = await encryptAesGcm(canonicalDoc, passKey);
    leafHashes.push(leaf);
    docCiphertexts.push({
      docType: doc.type,
      ciphertext: enc.ciphertext,
      iv: enc.iv
    });
  }

  const tree = await buildMerkle(leafHashes);
  const proofs = docCiphertexts.map((doc, idx) => ({
    docType: doc.docType,
    sha256: leafHashes[idx],
    proof: tree.getProof(idx)
  }));

  const { wrappedPassKey, salt } = await wrapKey(passKey, pin);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
  const { publicKey, signature } = await signPass({
    id: `bot-${Date.now().toString(36)}`,
    eventId: String(eventId),
    merkleRoot: tree.root,
    expiresAt
  });

  const validatedBody = createPassSchema.parse({
    eventId: String(eventId),
    merkleRoot: tree.root,
    proofs,
    docCiphertexts,
    wrappedPassKey,
    salt,
    publicKey,
    signature,
    ttlMinutes
  });

  const res = await invokeController(createPass, { user, body: validatedBody });
  if (!res.success) return res;

  return {
    success: true,
    status: res.status,
    data: {
      passId: res.data.passId,
      shortCode: res.data.shortCode,
      merkleRoot: tree.root,
      expiresAt,
      docCount: docCiphertexts.length
    }
  };
}

export async function getStudentEventStatus(user, eventId) {
  const [participant, readinessRes, activePass] = await Promise.all([
    EventParticipant.findOne({ eventId, userId: user._id }).lean(),
    fetchEventReadiness(user, eventId),
    Pass.findOne({
      eventId,
      userId: user._id,
      revoked: false,
      expiresAt: { $gt: new Date() }
    })
      .select('shortCode merkleRoot expiresAt status')
      .sort({ createdAt: -1 })
      .lean()
  ]);

  return { participant, readinessRes, activePass };
}
