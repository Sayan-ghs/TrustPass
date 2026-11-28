import { z } from 'zod';
import Document from '../models/Document.js';
import { env } from '../config/env.js';
import { getIssuerPublicKeyPem, signDocumentHash } from '../services/issuer.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

const hashSchema = z.string().regex(/^[a-fA-F0-9]{64}$/, 'Must be a 64-character hexadecimal hash')
  .transform((hash) => hash.toLowerCase());
const objectIdSchema = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid user ID')
  .transform((id) => id.toLowerCase());

export const signDocumentSchema = z.object({
  userId: objectIdSchema.optional(),
  sha256: hashSchema,
  type: z.string().trim().regex(/^[a-z][a-z0-9_]{1,63}$/)
}).strict();

export function demoIssuerOnly(req, res, next) {
  if (env.NODE_ENV === 'production' && env.DEMO_MODE !== 'true') {
    return sendError(res, 'Demo issuer signing is disabled in production', 403);
  }
  return next();
}

export function getPublicKey(req, res) {
  return sendSuccess(res, { publicKey: getIssuerPublicKeyPem() });
}

export async function signDocument(req, res) {
  const userId = req.body.userId ?? req.user._id.toString();
  if (req.user.role !== 'admin' && userId !== req.user._id.toString()) {
    return sendError(res, 'You can only sign your own documents', 403);
  }

  const issuerSig = signDocumentHash(req.body.sha256);
  const document = await Document.findOneAndUpdate(
    { userId, sha256: req.body.sha256, type: req.body.type },
    { $set: { trust: 'issuer-verified', issuerId: 'mock-university', issuerSig } },
    { new: true, runValidators: true }
  ).select('_id');

  if (!document) {
    return sendError(res, 'Matching document not found', 404);
  }

  return sendSuccess(res, { issuerId: 'mock-university', issuerSig });
}
