import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import test from 'node:test';
import User from '../src/models/User.js';
import { createBot } from '../bot/bot.js';
import TelegramLink from '../bot/models/TelegramLink.js';
import {
  buildMerkle,
  encryptAesGcm,
  generatePassKey,
  sha256Hex,
  signPass,
  wrapKey
} from '../bot/services/cryptoCompat.js';
import { renderPassQrPng } from '../bot/services/qrRender.js';
import { checkDocUploadRateLimit, checkEventCodeRateLimit } from '../bot/services/rateLimit.js';
import {
  createLinkCode,
  redeemLinkCode,
  resolveLinkedUser
} from '../bot/services/telegramLink.js';

function mockQuery(valueOrFn) {
  return {
    select() {
      return this;
    },
    lean() {
      return Promise.resolve(typeof valueOrFn === 'function' ? valueOrFn() : valueOrFn);
    },
    then(resolve, reject) {
      return Promise.resolve(typeof valueOrFn === 'function' ? valueOrFn() : valueOrFn).then(
        resolve,
        reject
      );
    }
  };
}

test('cryptoCompat wraps passKey with PIN and encrypts doc payload identically to Web Crypto', async () => {
  const passKey = await generatePassKey();
  const payload = JSON.stringify({ title: 'Aadhaar Card', type: 'aadhaar', holderName: 'Asha' });
  const { ciphertext, iv } = await encryptAesGcm(payload, passKey);
  const { wrappedPassKey, salt } = await wrapKey(passKey, '4829');

  // Simulate Organizer browser unwrap + decrypt
  const combined = Buffer.from(wrappedPassKey, 'base64');
  const wrapIv = combined.subarray(0, 12);
  const encKey = combined.subarray(12);
  const baseKey = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode('4829'),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const pinKey = await webcrypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: Buffer.from(salt, 'base64'), iterations: 60000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const rawPassKey = await webcrypto.subtle.decrypt(
    { name: 'AES-GCM', iv: wrapIv },
    pinKey,
    encKey
  );
  const unwrappedKey = await webcrypto.subtle.importKey(
    'raw',
    rawPassKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const decryptedBuf = await webcrypto.subtle.decrypt(
    { name: 'AES-GCM', iv: Buffer.from(iv, 'base64') },
    unwrappedKey,
    Buffer.from(ciphertext, 'base64')
  );
  assert.equal(new TextDecoder().decode(decryptedBuf), payload);

  const leaf = await sha256Hex(payload);
  const tree = await buildMerkle([leaf]);
  assert.equal(tree.root, leaf);

  const sig = await signPass({ id: 'p1', eventId: 'e1', merkleRoot: tree.root, expiresAt: '2027-01-01' });
  assert.ok(sig.publicKey.length > 20);
  assert.ok(sig.signature.length > 20);
});

test('renderPassQrPng generates valid PNG buffer', async () => {
  const png = await renderPassQrPng({
    passId: '507f1f77bcf86cd799439011',
    shortCode: '842916',
    merkleRoot: 'a'.repeat(64)
  });
  assert.equal(png[0], 0x89);
  assert.equal(png[1], 0x50);
  assert.equal(png[2], 0x4e);
  assert.equal(png[3], 0x47);
});

test('telegramLink creates 6-char code, redeems once, and resolves chatId -> userId', async (t) => {
  const links = [];
  const origFindOneAndUpdate = TelegramLink.findOneAndUpdate;
  const origFindOne = TelegramLink.findOne;
  const origUpdateMany = TelegramLink.updateMany;
  const origUserFindById = User.findById;

  t.after(() => {
    TelegramLink.findOneAndUpdate = origFindOneAndUpdate;
    TelegramLink.findOne = origFindOne;
    TelegramLink.updateMany = origUpdateMany;
    User.findById = origUserFindById;
  });

  const userId = '507f1f77bcf86cd799439011';
  User.findById = (id) =>
    mockQuery(String(id) === userId ? { _id: userId, name: 'Riya Sen', role: 'candidate' } : null);

  TelegramLink.findOneAndUpdate = async (filter, update) => {
    if (filter.linkCode) {
      const doc = links.find(
        (l) =>
          l.linkCode === filter.linkCode &&
          l.linkCodeExpiresAt &&
          l.linkCodeExpiresAt.getTime() > Date.now()
      );
      if (!doc) return null;
      Object.assign(doc, update.$set);
      if (update.$unset?.linkCode) delete doc.linkCode;
      if (update.$unset?.linkCodeExpiresAt) delete doc.linkCodeExpiresAt;
      return doc;
    }
    let doc = links.find((l) => String(l.userId) === String(filter.userId));
    if (!doc) {
      doc = { userId: filter.userId };
      links.push(doc);
    }
    Object.assign(doc, update.$set);
    doc.save = async () => doc;
    return doc;
  };

  TelegramLink.findOne = (filter) => {
    if (filter.linkCode) {
      return mockQuery(links.find((l) => l.linkCode === filter.linkCode) || null);
    }
    if (filter.telegramChatId) {
      return mockQuery(links.find((l) => l.telegramChatId === filter.telegramChatId) || null);
    }
    return mockQuery(null);
  };

  TelegramLink.updateMany = async () => ({ modifiedCount: 0 });

  assert.equal(await resolveLinkedUser('999001'), null);

  const created = await createLinkCode(userId);
  assert.match(created.code, /^[A-Z0-9]{6}$/);

  const bad = await redeemLinkCode('999001', 'WRONG1');
  assert.ok(bad.error);

  const ok = await redeemLinkCode('999001', created.code);
  assert.equal(ok.user.name, 'Riya Sen');

  // Code must be deleted/expired after use
  const reuse = await redeemLinkCode('999002', created.code);
  assert.ok(reuse.error);

  const resolved = await resolveLinkedUser('999001');
  assert.equal(resolved.user.name, 'Riya Sen');
});

test('rateLimit enforces 5 event lookups / 15m and 20 uploads / hr per chatId', () => {
  const chatId = `rl-${Date.now()}`;
  for (let i = 0; i < 5; i++) {
    assert.equal(checkEventCodeRateLimit(chatId).allowed, true);
  }
  assert.equal(checkEventCodeRateLimit(chatId).allowed, false);

  for (let i = 0; i < 20; i++) {
    assert.equal(checkDocUploadRateLimit(chatId).allowed, true);
  }
  assert.equal(checkDocUploadRateLimit(chatId).allowed, false);
});

test('createBot initializes Telegraf instance with scene and commands', () => {
  const bot = createBot('123456:TEST_TOKEN');
  assert.ok(bot);
});
