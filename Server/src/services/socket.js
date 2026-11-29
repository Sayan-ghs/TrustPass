import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import Event from '../models/Event.js';
import Pass from '../models/Pass.js';
import User from '../models/User.js';
import { canAccessEvent } from './eventAccess.js';

let io;

function acknowledge(callback, result) {
  if (typeof callback === 'function') {
    callback(result);
  }
}

export function initializeSocket(httpServer, corsOptions) {
  io = new Server(httpServer, { cors: corsOptions });
  // const io = new Server(httpServer, { cors: { origin: allowed, credentials: true } });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || token.length === 0) {
      return next(new Error('Authentication required'));
    }

    let claims;
    try {
      claims = jwt.verify(token, env.JWT_SECRET);
    } catch {
      return next(new Error('Invalid or expired token'));
    }

    if (typeof claims !== 'object' || typeof claims.sub !== 'string') {
      return next(new Error('Invalid or expired token'));
    }

    try {
      const user = await User.findById(claims.sub).select('_id role');
      if (!user) {
        return next(new Error('User account not found'));
      }

      socket.data.user = { id: user.id, role: user.role };
      return next();
    } catch (error) {
      console.error('Socket authentication lookup failed:', error);
      return next(new Error('Authentication service unavailable'));
    }
  });

  io.on('connection', (socket) => {
    // FEATURE: Join personal user room for live access-request and approval notifications.
    if (socket.data.user?.id) {
      socket.join(`user:${socket.data.user.id}`);
    }

    socket.on('join:event', async (payload, callback) => {
      try {
        const eventId = payload?.eventId;
        if (typeof eventId !== 'string' || !mongoose.isValidObjectId(eventId)) {
          return acknowledge(callback, { success: false, error: 'Invalid event ID' });
        }

        const user = socket.data.user;
        if (!['verifier', 'admin'].includes(user.role)) {
          return acknowledge(callback, { success: false, error: 'Insufficient permissions' });
        }

        const event = await Event.findById(eventId).select('orgId verifierIds');
        if (!event) {
          return acknowledge(callback, { success: false, error: 'Event not found' });
        }
        if (!canAccessEvent(user, event)) {
          return acknowledge(callback, { success: false, error: 'Not assigned to this event' });
        }

        await socket.join(`event:${eventId}`);
        return acknowledge(callback, { success: true });
      } catch (error) {
        console.error('Socket event-room join failed:', error);
        return acknowledge(callback, { success: false, error: 'Unable to join event room' });
      }
    });

    socket.on('join:pass', async (payload, callback) => {
      try {
        const passId = payload?.passId;
        if (typeof passId !== 'string' || !mongoose.isValidObjectId(passId)) {
          return acknowledge(callback, { success: false, error: 'Invalid pass ID' });
        }

        const pass = await Pass.findById(passId).select('userId eventId');
        if (!pass) {
          return acknowledge(callback, { success: false, error: 'Pass not found' });
        }

        const user = socket.data.user;
        const isOwner = pass.userId.toString() === user.id;
        let isAuthorizedVerifier = false;
        if (['verifier', 'admin'].includes(user.role)) {
          const event = await Event.findById(pass.eventId).select('orgId verifierIds');
          isAuthorizedVerifier = Boolean(event && canAccessEvent(user, event));
        }
        if (!isOwner && !isAuthorizedVerifier) {
          return acknowledge(callback, { success: false, error: 'Not authorized for this pass' });
        }

        await socket.join(`pass:${passId}`);
        return acknowledge(callback, { success: true });
      } catch (error) {
        console.error('Socket pass-room join failed:', error);
        return acknowledge(callback, { success: false, error: 'Unable to join pass room' });
      }
    });
  });

  return io;
}

export function emitTo(room, event, payload) {
  if (!io) {
    throw new Error('Socket.IO has not been initialized');
  }
  return io.to(room).emit(event, payload);
}
