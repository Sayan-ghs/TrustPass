import assert from 'node:assert/strict';
import test from 'node:test';
import AuditLog from '../src/models/AuditLog.js';
import Document from '../src/models/Document.js';
import Event from '../src/models/Event.js';
import EventParticipant from '../src/models/EventParticipant.js';
import Vault from '../src/models/Vault.js';
import { addDocument } from '../src/controllers/vaultController.js';
import { getReadiness } from '../src/controllers/eventsController.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

function mockQuery(valueOrFn) {
  const query = {
    select() {
      return this;
    },
    sort() {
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
  return query;
}

test('Document schema enforces unique (userId, sha256) and not (userId, type)', () => {
  const indexes = Document.schema.indexes();
  const hasUserShaUnique = indexes.some(
    ([fields, opts]) => fields.userId === 1 && fields.sha256 === 1 && opts?.unique === true
  );
  const hasUserTypeUnique = indexes.some(
    ([fields, opts]) => fields.userId === 1 && fields.type === 1 && opts?.unique === true
  );

  assert.equal(hasUserShaUnique, true);
  assert.equal(hasUserTypeUnique, false);
});

test('addDocument allows multiple distinct docs of same type and rejects duplicate sha256 with 409', async (t) => {
  const stored = [];
  const origFindOne = Document.findOne;
  const origCreate = Document.create;
  const origDeleteOne = Document.deleteOne;
  const origVaultFindOneAndUpdate = Vault.findOneAndUpdate;
  const origAuditCreate = AuditLog.create;

  t.after(() => {
    Document.findOne = origFindOne;
    Document.create = origCreate;
    Document.deleteOne = origDeleteOne;
    Vault.findOneAndUpdate = origVaultFindOneAndUpdate;
    AuditLog.create = origAuditCreate;
  });

  Document.findOne = ({ userId, sha256 }) =>
    mockQuery(() => stored.find((d) => String(d.userId) === String(userId) && d.sha256 === sha256) || null);

  Document.create = async (doc) => {
    const created = {
      ...doc,
      _id: `507f1f77bcf86cd79943901${stored.length + 2}`,
      createdAt: new Date()
    };
    stored.push(created);
    return created;
  };
  Document.deleteOne = () => mockQuery({ deletedCount: 1 });
  Vault.findOneAndUpdate = () => mockQuery({ userId: '507f1f77bcf86cd799439011', merkleRoot: 'root' });
  AuditLog.create = async (entry) => entry;

  const user = { _id: '507f1f77bcf86cd799439011', name: 'Test Student' };
  const hash1 = '1'.repeat(64);
  const hash2 = '2'.repeat(64);

  const req1 = {
    user,
    body: {
      type: 'marksheet_12',
      ciphertext: 'Y2lwaGVyMQ==',
      iv: 'aXYx',
      sha256: hash1,
      merkleRoot: hash1,
      leaves: [hash1],
      metadata: { name: 'Test Student' }
    }
  };
  const res1 = createMockRes();
  await addDocument(req1, res1, (err) => {
    throw err;
  });
  assert.equal(res1.statusCode, 201);
  assert.equal(res1.body.success, true);

  // Second distinct marksheet_12 must succeed and not overwrite the first.
  const req2 = {
    user,
    body: {
      type: 'marksheet_12',
      ciphertext: 'Y2lwaGVyMg==',
      iv: 'aXYy',
      sha256: hash2,
      merkleRoot: hash2,
      leaves: [hash2],
      metadata: { name: 'Test Student' }
    }
  };
  const res2 = createMockRes();
  await addDocument(req2, res2, (err) => {
    throw err;
  });
  assert.equal(res2.statusCode, 201);
  assert.equal(stored.length, 2);

  // Re-uploading the exact same sha256 (even uppercase) must fail with 409.
  const reqDup = {
    user,
    body: {
      type: 'marksheet_12',
      ciphertext: 'Y2lwaGVyMQ==',
      iv: 'aXYx',
      sha256: hash1.toUpperCase(),
      merkleRoot: hash1,
      leaves: [hash1],
      metadata: { name: 'Test Student' }
    }
  };
  const resDup = createMockRes();
  await addDocument(reqDup, resDup, (err) => {
    throw err;
  });
  assert.equal(resDup.statusCode, 409);
  assert.equal(resDup.body.success, false);
  assert.equal(resDup.body.error, 'This exact document is already in your vault');
  assert.equal(stored.length, 2);
});

test('getReadiness shares full vault across Event A and Event B and prefers issuer-verified docs', async (t) => {
  const origEventFindById = Event.findById;
  const origParticipantFindOne = EventParticipant.findOne;
  const origParticipantUpdateOne = EventParticipant.updateOne;
  const origDocFind = Document.find;

  t.after(() => {
    Event.findById = origEventFindById;
    EventParticipant.findOne = origParticipantFindOne;
    EventParticipant.updateOne = origParticipantUpdateOne;
    Document.find = origDocFind;
  });

  const userId = '507f1f77bcf86cd799439011';
  const eventAId = '507f1f77bcf86cd799439021';
  const eventBId = '507f1f77bcf86cd799439022';

  const eventsById = {
    [eventAId]: {
      _id: eventAId,
      name: 'Event A',
      date: '2027-02-01',
      requiredDocs: [
        { type: 'aadhaar', mandatory: true },
        { type: 'marksheet_12', mandatory: true }
      ]
    },
    [eventBId]: {
      _id: eventBId,
      name: 'Event B',
      date: '2027-03-01',
      requiredDocs: [{ type: 'marksheet_12', mandatory: true }]
    }
  };

  Event.findById = (id) => mockQuery(eventsById[id] || null);
  EventParticipant.findOne = () =>
    mockQuery({ _id: '507f1f77bcf86cd799439031', eventId: 'any', userId, status: 'joined' });
  EventParticipant.updateOne = () => mockQuery({ modifiedCount: 1 });

  const vaultDocs = [
    {
      _id: 'doc-aadhaar',
      userId,
      type: 'aadhaar',
      sha256: 'a'.repeat(64),
      merkleRoot: 'a'.repeat(64),
      trust: 'self-declared',
      metadata: { name: 'Student' },
      createdAt: new Date('2026-01-01T00:00:00Z')
    },
    {
      _id: 'doc-ms-newer-self',
      userId,
      type: 'marksheet_12',
      sha256: 'b'.repeat(64),
      merkleRoot: 'b'.repeat(64),
      trust: 'self-declared',
      metadata: { name: 'Student' },
      createdAt: new Date('2026-02-01T00:00:00Z')
    },
    {
      _id: 'doc-ms-older-verified',
      userId,
      type: 'marksheet_12',
      sha256: 'c'.repeat(64),
      merkleRoot: 'c'.repeat(64),
      trust: 'issuer-verified',
      metadata: { name: 'Student' },
      createdAt: new Date('2026-01-15T00:00:00Z')
    }
  ];

  const queriesSeen = [];
  Document.find = (query) => {
    queriesSeen.push(query);
    return mockQuery(() => [...vaultDocs].sort((a, b) => b.createdAt - a.createdAt));
  };

  const user = { _id: userId, name: 'Student' };

  const resA = createMockRes();
  await getReadiness({ user, params: { id: eventAId } }, resA, (err) => {
    throw err;
  });
  assert.equal(resA.statusCode, 200);
  assert.equal(resA.body.data.readinessPercentage, 100);
  const msA = resA.body.data.readiness.find((item) => item.type === 'marksheet_12');
  assert.equal(msA.status, 'ready');
  assert.equal(msA.source, 'digilocker-verified');

  const resB = createMockRes();
  await getReadiness({ user, params: { id: eventBId } }, resB, (err) => {
    throw err;
  });
  assert.equal(resB.statusCode, 200);
  assert.equal(resB.body.data.readinessPercentage, 100);
  const msB = resB.body.data.readiness.find((item) => item.type === 'marksheet_12');
  assert.equal(msB.status, 'ready');
  assert.equal(msB.source, 'digilocker-verified');

  // Verify neither query scoped by eventId.
  assert.deepEqual(queriesSeen, [{ userId }, { userId }]);
});
