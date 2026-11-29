import mongoose from 'mongoose';
import { env } from './env.js';

// FIX: Percent-encode unescaped special characters in MongoDB URI credentials (e.g. '@', '#', ':')
// without double-encoding already-escaped passwords.
function normalizeMongoUri(uri) {
  const schemeIdx = uri.indexOf('://');
  if (schemeIdx === -1) return uri;

  const schemeEnd = schemeIdx + 3;
  const slashIdx = uri.indexOf('/', schemeEnd);
  const authorityEnd = slashIdx === -1 ? uri.length : slashIdx;
  const authority = uri.slice(schemeEnd, authorityEnd);
  const atIdx = authority.lastIndexOf('@');
  if (atIdx === -1) return uri;

  const userinfo = authority.slice(0, atIdx);
  const host = authority.slice(atIdx + 1);
  const colonIdx = userinfo.indexOf(':');
  if (colonIdx === -1) return uri;

  const rawUser = userinfo.slice(0, colonIdx);
  const rawPass = userinfo.slice(colonIdx + 1);
  const safeEncode = (val) => {
    try {
      return encodeURIComponent(decodeURIComponent(val));
    } catch {
      return encodeURIComponent(val);
    }
  };

  return `${uri.slice(0, schemeEnd)}${safeEncode(rawUser)}:${safeEncode(rawPass)}@${host}${uri.slice(authorityEnd)}`;
}

export async function connectToDatabase() {
  await mongoose.connect(normalizeMongoUri(env.MONGODB_URI));
  // FIX: Drop legacy unique phone_1 index if present so students registering without a phone
  // (or with an empty phone) never hit E11000 -> 409 Conflict on a brand new email.
  await mongoose.connection.collection('users').dropIndex('phone_1').catch(() => {});
  console.info('Connected to MongoDB');
}
