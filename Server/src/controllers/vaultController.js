import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { computeVerificationStatus } from '../config/verification.js';
import Document from '../models/Document.js';
import Vault from '../models/Vault.js';
import { writeAuditLog } from '../services/audit.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

const hashSchema = z.string().regex(/^[a-fA-F0-9]{64}$/, 'Must be a 64-character hexadecimal hash')
  .transform((hash) => hash.toLowerCase());
const base64Schema = z.string().min(1).regex(
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
  'Must be base64-encoded'
);
const dateSchema = z.string().datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be an ISO date'));
const metadataSchema = z.object({
  name: z.string().trim().max(200).optional(),
  dob: dateSchema.optional(),
  fileSizeKB: z.number().finite().nonnegative().optional(),
  issuedOn: dateSchema.optional(),
  expiresOn: dateSchema.optional()
}).strict();
const vaultStateSchema = z.object({
  merkleRoot: hashSchema,
  leaves: z.array(hashSchema).max(10000)
});

export const addDocumentSchema = z.object({
  type: z.string().trim().regex(/^[a-z][a-z0-9_]{1,63}$/, 'Use a lowercase document type slug'),
  ciphertext: base64Schema,
  iv: base64Schema,
  sha256: hashSchema,
  metadata: metadataSchema.default({}),
  importToken: z.string().min(1).max(4096).optional(),
  ...vaultStateSchema.shape
}).strict();

export const updateVaultSchema = vaultStateSchema.strict();

export const documentIdSchema = z.object({
  id: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid document ID')
});

export async function addDocument(req, res) {
  const { type, ciphertext, iv, sha256, metadata, merkleRoot, leaves, importToken } = req.body;
  const normalizedHash = sha256.toLowerCase();

  // FIX: Deduplicate strictly on identical sha256 per user; allow multiple distinct files of the same type.
  const existingDuplicate = await Document.findOne({
    userId: req.user._id,
    sha256: normalizedHash
  }).select('_id').lean();
  if (existingDuplicate) {
    return sendError(res, 'This exact document is already in your vault', 409);
  }

  // FEATURE: Verify optional DigiLocker importToken; reject invalid/tampered tokens with 400.
  let trust = 'self-declared';
  let source = 'upload';
  let issuerId;

  if (importToken) {
    let claims;
    try {
      claims = jwt.verify(importToken, env.JWT_SECRET);
    } catch {
      return sendError(res, 'Invalid or expired DigiLocker importToken', 400);
    }

    if (
      typeof claims !== 'object' ||
      claims.source !== 'digilocker' ||
      claims.userId !== req.user.id ||
      String(claims.sha256 || '').toLowerCase() !== sha256.toLowerCase() ||
      claims.type !== type
    ) {
      return sendError(res, 'DigiLocker importToken does not match uploaded document', 400);
    }

    trust = 'issuer-verified';
    source = 'digilocker';
    issuerId = claims.issuerId;
  }

  const document = await Document.create({
    userId: req.user._id,
    type,
    ciphertext,
    iv,
    sha256,
    trust,
    source,
    ...(issuerId ? { issuerId } : {}),
    metadata
  });

  try {
    await Vault.findOneAndUpdate(
      { userId: req.user._id },
      { $set: { merkleRoot, leaves }, $setOnInsert: { userId: req.user._id } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    await Document.deleteOne({ _id: document._id, userId: req.user._id });
    throw error;
  }

  // FEATURE: Recompute user verificationStatus automatically whenever an issuer-verified doc is added.
  let verification = null;
  if (trust === 'issuer-verified') {
    verification = await computeVerificationStatus(req.user._id);
  }

  return sendSuccess(res, {
    document: {
      id: document.id,
      type: document.type,
      sha256: document.sha256,
      trust: document.trust,
      source: document.source
    },
    merkleRoot,
    ...(verification ? { verificationStatus: verification.status } : {})
  }, 201);
}

export async function getVault(req, res) {
  const [documents, vault] = await Promise.all([
    Document.find({ userId: req.user._id })
      .select('type sha256 trust source issuerId issuerSig metadata createdAt updatedAt')
      .sort({ createdAt: -1 })
      .lean(),
    Vault.findOne({ userId: req.user._id }).select('merkleRoot').lean()
  ]);

  return sendSuccess(res, {
    docs: documents.map((document) => ({
      id: document._id,
      type: document.type,
      sha256: document.sha256,
      trust: document.trust,
      source: document.source || 'upload',
      issuerId: document.issuerId,
      issuerSig: document.issuerSig,
      metadata: document.metadata,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt
    })),
    merkleRoot: vault?.merkleRoot ?? null
  });
}

export async function getDocument(req, res) {
  const document = await Document.findOne({
    _id: req.params.id,
    userId: req.user._id
  }).lean();

  if (!document) {
    return sendError(res, 'Document not found', 404);
  }

  await writeAuditLog({
    req,
    action: 'doc_viewed',
    docType: document.type
  });

  return sendSuccess(res, {
    id: document._id,
    type: document.type,
    ciphertext: document.ciphertext,
    iv: document.iv,
    sha256: document.sha256,
    trust: document.trust,
    issuerId: document.issuerId,
    issuerSig: document.issuerSig,
    metadata: document.metadata,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt
  });
}

export async function deleteDocument(req, res) {
  const { merkleRoot, leaves } = req.body;
  const document = await Document.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id
  });

  if (!document) {
    return sendError(res, 'Document not found', 404);
  }

  try {
    await Vault.findOneAndUpdate(
      { userId: req.user._id },
      { $set: { merkleRoot, leaves }, $setOnInsert: { userId: req.user._id } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    try {
      await Document.create(document.toObject());
    } catch (restoreError) {
      throw new AggregateError(
        [error, restoreError],
        'Vault update failed and the deleted document could not be restored'
      );
    }
    throw error;
  }

  return sendSuccess(res, { deleted: true, merkleRoot });
}
