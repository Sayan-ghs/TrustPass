import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import DigilockerSession from '../models/DigilockerSession.js';
import User from '../models/User.js';
import { getProvider } from '../services/digilocker/index.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

// FEATURE: DigiLocker OAuth2 + PKCE controller (never persists plaintext files or logs tokens).

export const importDocsSchema = z.object({
  docIds: z.array(z.string().min(1).max(200)).min(1).max(10)
}).strict();

function getPrimaryClientOrigin() {
  return (env.CLIENT_ORIGIN || 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, '');
}

function resolveAllowedClientOrigin(req) {
  const allowed = (env.CLIENT_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const reqOrigin = (req.get('origin') || '').trim().replace(/\/$/, '');
  if (reqOrigin && allowed.includes(reqOrigin)) {
    return reqOrigin;
  }
  return allowed[0] || 'http://localhost:3000';
}

function generatePkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function getConfig(req, res) {
  return sendSuccess(res, { mode: env.DIGILOCKER_MODE });
}

export async function connectDigilocker(req, res) {
  const provider = getProvider();
  const state = crypto.randomBytes(24).toString('base64url');
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  const clientOrigin = resolveAllowedClientOrigin(req);

  await DigilockerSession.create({
    userId: req.user._id,
    state,
    codeVerifier,
    clientOrigin,
    status: 'pending',
    expiresAt
  });

  const url = provider.getAuthorizeUrl({
    userId: req.user.id,
    state,
    codeChallenge,
    clientOrigin
  });

  return sendSuccess(res, { url });
}

export async function handleCallback(req, res) {
  const fallbackOrigin = getPrimaryClientOrigin();
  const { state, code, error } = req.query;

  if (error === 'access_denied') {
    let origin = fallbackOrigin;
    if (typeof state === 'string') {
      const existing = await DigilockerSession.findOneAndDelete({ state }).lean();
      if (existing?.clientOrigin) origin = existing.clientOrigin;
    }
    return res.redirect(`${origin}/student?digilocker=denied`);
  }

  if (typeof state !== 'string' || typeof code !== 'string' || !state || !code) {
    return res.redirect(`${fallbackOrigin}/student?digilocker=error`);
  }

  const session = await DigilockerSession.findOne({ state });
  const origin = session?.clientOrigin || fallbackOrigin;
  if (!session || session.expiresAt.getTime() <= Date.now()) {
    return res.redirect(`${origin}/student?digilocker=error`);
  }

  try {
    const provider = getProvider();
    const { accessToken } = await provider.exchangeCode({
      code,
      codeVerifier: session.codeVerifier
    });

    session.accessToken = accessToken;
    session.status = 'connected';
    await session.save();

    return res.redirect(`${origin}/student?digilocker=connected`);
  } catch {
    session.status = 'error';
    await session.save();
    return res.redirect(`${origin}/student?digilocker=error`);
  }
}

export async function listDocuments(req, res) {
  const session = await DigilockerSession.findOne({
    userId: req.user._id,
    status: 'connected',
    accessToken: { $ne: null },
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  if (!session) {
    return sendError(res, 'DigiLocker is not connected or session expired', 401);
  }

  const provider = getProvider();
  const documents = await provider.listIssuedDocuments(session.accessToken, req.user);
  return sendSuccess(res, { documents });
}

export async function importDocuments(req, res) {
  const session = await DigilockerSession.findOne({
    userId: req.user._id,
    status: 'connected',
    accessToken: { $ne: null },
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  if (!session) {
    return sendError(res, 'DigiLocker is not connected or session expired', 401);
  }

  const user = await User.findById(req.user._id).select('_id name email').lean();
  const provider = getProvider();
  const { docIds } = req.body;

  const items = [];
  for (const docId of docIds) {
    const pulled = await provider.pullDocument(session.accessToken, docId, user || req.user);
    const sha256 = crypto.createHash('sha256').update(pulled.buffer).digest('hex');

    const importToken = jwt.sign(
      {
        userId: req.user.id,
        sha256,
        type: pulled.type,
        issuerId: pulled.issuerId,
        source: 'digilocker'
      },
      env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    items.push({
      docId: pulled.docId,
      type: pulled.type,
      title: pulled.title,
      fileBase64: pulled.buffer.toString('base64'),
      mimeType: pulled.mimeType,
      metadata: pulled.metadata,
      issuerId: pulled.issuerId,
      importToken
    });
  }

  return sendSuccess(res, { items });
}

export async function disconnectDigilocker(req, res) {
  await DigilockerSession.deleteMany({ userId: req.user._id });
  return sendSuccess(res, { disconnected: true });
}
