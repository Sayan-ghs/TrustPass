import crypto from 'node:crypto';
import { env } from '../../src/config/env.js';
import User from '../../src/models/User.js';
import TelegramLink from '../models/TelegramLink.js';

const LINK_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LINK_CODE_TTL_MS = 10 * 60 * 1000;

function generateCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += LINK_CODE_CHARS[bytes[i] % LINK_CODE_CHARS.length];
  }
  return out;
}

export async function createLinkCode(userId) {
  const code = generateCode(6);
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);

  await TelegramLink.findOneAndUpdate(
    { userId },
    {
      $set: {
        linkCode: code,
        linkCodeExpiresAt: expiresAt
      }
    },
    { upsert: true, new: true }
  );

  return {
    code,
    expiresAt: expiresAt.toISOString(),
    botUsername: env.BOT_USERNAME || 'TrustPassBot'
  };
}

export async function redeemLinkCode(telegramChatId, rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return {
      error:
        'Please provide a valid 6-character link code from Account Menu → Link Telegram on the web dashboard (not an event Room ID).'
    };
  }

  const chatIdStr = String(telegramChatId);
  // Atomically consume a valid, unexpired code so it cannot be replayed concurrently.
  const link = await TelegramLink.findOneAndUpdate(
    {
      linkCode: code,
      linkCodeExpiresAt: { $gt: new Date() }
    },
    {
      $set: {
        telegramChatId: chatIdStr,
        linkedAt: new Date()
      },
      $unset: {
        linkCode: 1,
        linkCodeExpiresAt: 1
      }
    },
    { new: true }
  );

  if (!link) {
    return {
      error:
        'This link code is invalid or has expired. Generate a new code from Account Menu → Link Telegram on your web dashboard (note: /link is for the Telegram link code, not an event Room ID).'
    };
  }

  const user = await User.findById(link.userId).select('_id name email role').lean();
  if (!user) {
    return { error: 'Associated TrustPass account was not found.' };
  }

  // Ensure one telegramChatId only points to the latest linked user
  await TelegramLink.updateMany(
    { telegramChatId: chatIdStr, userId: { $ne: link.userId } },
    { $unset: { telegramChatId: 1, linkedAt: 1 } }
  );

  return { user };
}

export async function resolveLinkedUser(telegramChatId) {
  const link = await TelegramLink.findOne({ telegramChatId: String(telegramChatId) })
    .select('userId lastEventId')
    .lean();
  if (!link) return null;

  const user = await User.findById(link.userId).select('_id name email role').lean();
  if (!user) return null;

  return { user, lastEventId: link.lastEventId || null };
}

export async function setLastEventForChat(telegramChatId, eventId) {
  await TelegramLink.updateOne(
    { telegramChatId: String(telegramChatId) },
    { $set: { lastEventId: eventId } }
  );
}
