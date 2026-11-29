#!/usr/bin/env node
/**
 * TrustPass End-to-End API Diagnostic Script (Node 18+ built-in fetch).
 * Usage:
 *   API_URL=https://trustpass-1.onrender.com ORGANIZER_INVITE_CODE=TRUSTPASS_ORGANIZER_2025 node scripts/diagnose.mjs
 */

const BASE = (process.env.API_URL || 'http://localhost:8000').replace(/\/+$/, '');
const INVITE = process.env.ORGANIZER_INVITE_CODE || 'TRUSTPASS_ORGANIZER_2025';
const ts = Date.now();
const studentEmail = `student.${ts}@test.edu`;
const organizerEmail = `org.${ts}@test.edu`;
const password = 'TestPassword123!';

let passed = 0;
let failed = 0;

async function step(name, fn) {
  try {
    const info = await fn();
    passed += 1;
    console.log(`PASS | ${name}${info ? ` — ${info}` : ''}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL | ${name} — ${err.message}`);
  }
}

async function req(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(`HTTP ${res.status}: ${json.error || res.statusText}`);
  }
  return { status: res.status, data: json.data };
}

async function main() {
  console.log(`Diagnosing TrustPass API at ${BASE}\n`);

  let studentToken = '';
  let organizerToken = '';
  let eventId = '';
  let roomId = '';
  let passId = '';
  let shortCode = '';

  await step('Health check', async () => {
    const r = await req('/health');
    return `status=${r.data?.status}`;
  });

  await step('Register student', async () => {
    const r = await req('/api/auth/student/register', {
      method: 'POST',
      body: { name: 'Diag Student', email: studentEmail, password },
    });
    studentToken = r.data.token;
    return `role=${r.data.user.role}, name=${r.data.user.name}`;
  });

  await step('Login student', async () => {
    const r = await req('/api/auth/student/login', {
      method: 'POST',
      body: { email: studentEmail, password },
    });
    studentToken = r.data.token;
    return `HTTP ${r.status}`;
  });

  await step('GET /api/auth/me (student)', async () => {
    const r = await req('/api/auth/me', { token: studentToken });
    return `name=${r.data.user.name}`;
  });

  await step('Register organizer', async () => {
    const r = await req('/api/auth/organizer/register', {
      method: 'POST',
      body: { name: 'Diag Organizer', email: organizerEmail, password, inviteCode: INVITE },
    });
    organizerToken = r.data.token;
    return `role=${r.data.user.role}`;
  });

  await step('Login organizer', async () => {
    const r = await req('/api/auth/organizer/login', {
      method: 'POST',
      body: { email: organizerEmail, password },
    });
    organizerToken = r.data.token;
    return `HTTP ${r.status}`;
  });

  await step('Create event as organizer', async () => {
    const r = await req('/api/events', {
      method: 'POST',
      token: organizerToken,
      body: {
        name: `Diag Drive ${ts}`,
        date: '2027-01-15',
        requiredDocs: [{ type: 'aadhaar', mandatory: true, notes: 'Aadhaar' }],
      },
    });
    eventId = r.data.event._id || r.data.event.id;
    roomId = r.data.event.roomId;
    return `eventId=${eventId}, roomId=${roomId}`;
  });

  await step('Lookup event by Room ID (student)', async () => {
    const r = await req(`/api/events/by-room/${roomId}`, { token: studentToken });
    return `name=${r.data.event.name}`;
  });

  await step('Join event (student)', async () => {
    const r = await req(`/api/events/${eventId}/join`, { method: 'POST', token: studentToken });
    return `status=${r.data.participant.status}`;
  });

  await step('List events', async () => {
    const r = await req('/api/events', { token: studentToken });
    return `count=${r.data.events.length}`;
  });

  const sha = 'a'.repeat(64);
  await step('Upload vault doc (student)', async () => {
    const r = await req('/api/vault/docs', {
      method: 'POST',
      token: studentToken,
      body: {
        type: 'aadhaar',
        ciphertext: 'dGVzdA==',
        iv: 'dGVzdA==',
        sha256: sha,
        merkleRoot: sha,
        leaves: [sha],
        metadata: { name: 'Diag Student' },
      },
    });
    return `docId=${r.data.document.id}`;
  });

  await step('Get event readiness (student)', async () => {
    const r = await req(`/api/events/${eventId}/readiness`, { token: studentToken });
    return `readiness=${r.data.readinessPercentage}%`;
  });

  const msHash1 = 'b'.repeat(64);
  const msHash2 = 'c'.repeat(64);
  await step('Upload two distinct marksheet_12 docs', async () => {
    await req('/api/vault/docs', {
      method: 'POST',
      token: studentToken,
      body: {
        type: 'marksheet_12',
        ciphertext: 'dGVzdDE=',
        iv: 'dGVzdA==',
        sha256: msHash1,
        merkleRoot: msHash1,
        leaves: [msHash1],
        metadata: { name: 'Diag Student' },
      },
    });
    await req('/api/vault/docs', {
      method: 'POST',
      token: studentToken,
      body: {
        type: 'marksheet_12',
        ciphertext: 'dGVzdDI=',
        iv: 'dGVzdA==',
        sha256: msHash2,
        merkleRoot: msHash2,
        leaves: [msHash2],
        metadata: { name: 'Diag Student' },
      },
    });
    const vaultRes = await req('/api/vault', { token: studentToken });
    const msDocs = vaultRes.data.documents.filter((d) => d.type === 'marksheet_12');
    if (msDocs.length !== 2) {
      throw new Error(`Expected 2 marksheet_12 docs, got ${msDocs.length}`);
    }
    return `marksheet_12 count=${msDocs.length}`;
  });

  await step('Reject duplicate sha256 upload with 409', async () => {
    const res = await fetch(`${BASE}/api/vault/docs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        type: 'marksheet_12',
        ciphertext: 'dGVzdDE=',
        iv: 'dGVzdA==',
        sha256: msHash1,
        merkleRoot: msHash1,
        leaves: [msHash1],
        metadata: { name: 'Diag Student' },
      }),
    });
    const json = await res.json();
    if (res.status !== 409 || json.error !== 'This exact document is already in your vault') {
      throw new Error(`Expected 409 duplicate rejection, got ${res.status} (${json.error})`);
    }
    return `HTTP ${res.status}: ${json.error}`;
  });

  await step('Event B shares vault docs without re-upload', async () => {
    const evB = await req('/api/events', {
      method: 'POST',
      token: organizerToken,
      body: {
        name: `Diag Drive B ${ts}`,
        date: '2027-02-20',
        requiredDocs: [
          { type: 'aadhaar', mandatory: true, notes: 'Aadhaar' },
          { type: 'marksheet_12', mandatory: true, notes: 'Class 12' },
        ],
      },
    });
    const eventBId = evB.data.event._id || evB.data.event.id;
    await req(`/api/events/${eventBId}/join`, { method: 'POST', token: studentToken });
    const r = await req(`/api/events/${eventBId}/readiness`, { token: studentToken });
    if (r.data.readinessPercentage !== 100) {
      throw new Error(`Expected Event B readiness 100%, got ${r.data.readinessPercentage}%`);
    }
    return `eventB readiness=${r.data.readinessPercentage}%`;
  });

  await step('Create pass (student)', async () => {
    const r = await req('/api/passes', {
      method: 'POST',
      token: studentToken,
      body: {
        eventId,
        merkleRoot: sha,
        proofs: [{ docType: 'aadhaar', sha256: sha, proof: [] }],
        docCiphertexts: [{ docType: 'aadhaar', ciphertext: 'dGVzdA==', iv: 'dGVzdA==' }],
        wrappedPassKey: 'wrapped',
        salt: 'salt',
        publicKey: 'pub',
        signature: 'sig',
        ttlMinutes: 60,
      },
    });
    passId = r.data.passId;
    shortCode = r.data.shortCode;
    return `passId=${passId}, shortCode=${shortCode}`;
  });

  await step('Verify pass by shortCode (organizer)', async () => {
    const r = await req(`/api/verify/${shortCode}`, { token: organizerToken });
    return `verified passId=${r.data.passId}`;
  });

  await step('Record decision (organizer)', async () => {
    const r = await req(`/api/verify/${passId}/decision`, {
      method: 'POST',
      token: organizerToken,
      body: { decision: 'approved', flags: [], note: 'Diag approved' },
    });
    return `decision=${r.data.checkin.decision}`;
  });

  await step('Get event checkins (organizer)', async () => {
    const r = await req(`/api/events/${eventId}/checkins`, { token: organizerToken });
    return `count=${r.data.checkins.length}`;
  });

  await step('Get audit logs (organizer)', async () => {
    const r = await req('/api/audit', { token: organizerToken });
    return `entries=${r.data.entries.length}`;
  });

  await step('Get DigiLocker config (student)', async () => {
    const r = await req('/api/digilocker/config', { token: studentToken });
    return `mode=${r.data.mode}`;
  });

  await step('Connect DigiLocker (student)', async () => {
    const r = await req('/api/digilocker/connect', { method: 'POST', token: studentToken });
    return `url=${r.data.url.slice(0, 48)}...`;
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  process.exitCode = failed > 0 ? 1 : 0;
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exitCode = 1;
});
