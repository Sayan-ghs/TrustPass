import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendError } from '../utils/apiResponse.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const authorization = req.get('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : null;

  if (!token) {
    return sendError(res, 'Authentication required', 401);
  }

  let claims;
  try {
    claims = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return sendError(res, 'Invalid or expired token', 401);
  }

  if (typeof claims !== 'object' || typeof claims.sub !== 'string') {
    return sendError(res, 'Invalid or expired token', 401);
  }

  const user = await User.findById(claims.sub).select(
    '_id phone email name role publicKey verificationStatus onboardingSeen verifiedAt'
  );
  if (!user) {
    return sendError(res, 'User account not found', 401);
  }

  req.user = user;
  return next();
});

export function requireRole(...roles) {
  return function checkRole(req, res, next) {
    if (!req.user) {
      return sendError(res, 'Authentication required', 401);
    }

    if (!roles.includes(req.user.role)) {
      return sendError(res, 'Insufficient permissions', 403);
    }

    return next();
  };
}
