import axios from 'axios';
import type {
  ApiResponse,
  AuditEntry,
  CheckInEntry,
  DecisionStatus,
  EventItem,
  EventReadiness,
  EventRequirement,
  PassArtifact,
  PassDocumentPayload,
  User,
  UserRole,
  VaultDocument,
  VerificationCheck,
  VerificationResult,
} from '../types';
import {
  broadcastMockEvent,
  computeReadiness,
  DOCUMENT_CATALOG,
  loadMockStore,
  saveMockStore,
} from '../mocks/data';
import { shortHash, verifyPassSignature, verifyProof } from '../crypto';

const API_URL = import.meta.env.VITE_API_URL || '';
export const USE_MOCK =
  import.meta.env.VITE_USE_MOCK === 'true' || !API_URL;

export const http = axios.create({
  baseURL: API_URL || '/api',
  timeout: 12000,
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('trustpass_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function delay(ms = 240): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCurrentMockUser(): User {
  try {
    const raw = localStorage.getItem('trustpass_user');
    if (raw) return JSON.parse(raw) as User;
  } catch {
    // ignore
  }
  return {
    id: 'usr-verifier-1',
    name: 'Meera Krishnan',
    phone: '+91 99001 12233',
    email: 'placement.desk@nit.edu.in',
    role: 'verifier',
  };
}

export const api = {
  async requestOtp(phone: string): Promise<ApiResponse<{ sent: boolean; demoHint: string }>> {
    if (!USE_MOCK) {
      const { data } = await http.post('/api/auth/otp', { phone });
      return data;
    }
    await delay(280);
    if (!phone || phone.replace(/\D/g, '').length < 8) {
      return { success: false, error: 'Enter a valid mobile number.' };
    }
    return { success: true, data: { sent: true, demoHint: '123456' } };
  },

  async verifyOtp(payload: {
    phone: string;
    otp: string;
    role: UserRole;
    name?: string;
    email?: string;
  }): Promise<ApiResponse<{ token: string; user: User }>> {
    if (!USE_MOCK) {
      const { data } = await http.post('/api/auth/verify', payload);
      return data;
    }
    await delay(320);
    if (payload.otp !== '123456') {
      return { success: false, error: 'Invalid OTP. Use demo code 123456.' };
    }
    const store = await loadMockStore();
    const fallback =
      payload.role === 'candidate' ? store.users.candidate : store.users.verifier;
    const user: User = {
      id: fallback.id,
      name: payload.name?.trim() || fallback.name,
      phone: payload.phone || fallback.phone,
      email: payload.email?.trim() || fallback.email,
      role: payload.role,
      institution: fallback.institution,
    };
    const token = `tp_mock_jwt_${btoa(`${user.id}:${user.role}:${Date.now()}`)}`;
    return { success: true, data: { token, user } };
  },

  async getEvents(): Promise<ApiResponse<EventItem[]>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/events');
      return data;
    }
    await delay(140);
    const store = await loadMockStore();
    return { success: true, data: store.events };
  },

  async createEvent(payload: {
    name: string;
    date: string;
    venue?: string;
    requiredDocs: EventRequirement[];
  }): Promise<ApiResponse<EventItem>> {
    if (!USE_MOCK) {
      const { data } = await http.post('/api/events', payload);
      return data;
    }
    await delay(260);
    const store = await loadMockStore();
    const currentUser = getCurrentMockUser();
    const created: EventItem = {
      id: `evt-${Date.now().toString(36)}`,
      name: payload.name.trim(),
      date: payload.date.trim() || '20 Dec 2026',
      venue: payload.venue?.trim() || 'Main Verification Desk',
      organizerName: currentUser.name,
      requiredDocs: payload.requiredDocs,
      createdAt: new Date().toISOString(),
    };
    store.events = [created, ...store.events];
    saveMockStore(store);
    return { success: true, data: created };
  },

  async parseCallLetter(file: File): Promise<
    ApiResponse<{
      eventName: string;
      eventDate: string;
      venue: string;
      requiredDocs: EventRequirement[];
    }>
  > {
    if (!USE_MOCK) {
      const form = new FormData();
      form.append('file', file);
      const { data } = await http.post('/api/events/parse', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    }
    await delay(550);
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    return {
      success: true,
      data: {
        eventName: cleanName.length > 4 ? `${cleanName} · Verification` : 'Spring Internship Drive 2027',
        eventDate: '19 Jan 2027',
        venue: 'Innovation Center · Bay 03',
        requiredDocs: [
          { type: 'aadhaar', label: 'Aadhaar Card', mandatory: true, issuerPreferred: true },
          { type: 'pan', label: 'PAN Card', mandatory: true, issuerPreferred: true },
          { type: 'class_10', label: 'Class 10 Marksheet', mandatory: true, issuerPreferred: true },
          { type: 'class_12', label: 'Class 12 Marksheet', mandatory: true, issuerPreferred: true },
          { type: 'degree_transcript', label: 'Semester 7 Transcript', mandatory: true, issuerPreferred: true },
          { type: 'passport_photo', label: 'Passport Photo', mandatory: true, issuerPreferred: false },
          { type: 'call_letter', label: 'Drive Call Letter', mandatory: true, issuerPreferred: true },
          { type: 'noc_letter', label: 'Internship NOC', mandatory: false, issuerPreferred: false },
        ],
      },
    };
  },

  async getEventReadiness(eventId: string): Promise<ApiResponse<EventReadiness>> {
    if (!USE_MOCK) {
      const { data } = await http.get(`/api/events/${eventId}/readiness`);
      return data;
    }
    await delay(120);
    const store = await loadMockStore();
    const event = store.events.find((e) => e.id === eventId) || store.events[0];
    if (!event) return { success: false, error: 'Event not found.' };
    return { success: true, data: computeReadiness(event, store.vault) };
  },

  async getVault(): Promise<ApiResponse<VaultDocument[]>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/vault');
      return data;
    }
    await delay(140);
    const store = await loadMockStore();
    return { success: true, data: store.vault };
  },

  async addVaultDoc(payload: {
    type: string;
    title?: string;
    ciphertext: string;
    iv: string;
    sha256: string;
    metadata: VaultDocument['metadata'];
    merkleRoot: string;
    leaves: string[];
    sizeBytes?: number;
    trustLevel?: VaultDocument['trustLevel'];
  }): Promise<ApiResponse<VaultDocument>> {
    if (!USE_MOCK) {
      const { data } = await http.post('/api/vault/docs', payload);
      return data;
    }
    await delay(200);
    const store = await loadMockStore();
    const catalogEntry = DOCUMENT_CATALOG.find((c) => c.type === payload.type);
    const doc: VaultDocument = {
      id: `doc-${Date.now().toString(36)}`,
      type: payload.type,
      title: payload.title || catalogEntry?.label || 'Uploaded Document',
      trustLevel: payload.trustLevel || catalogEntry?.trustLevel || 'self_declared',
      sizeBytes: payload.sizeBytes || 215000,
      uploadedAt: new Date().toISOString(),
      sha256: payload.sha256,
      iv: payload.iv,
      ciphertext: payload.ciphertext,
      merkleRoot: payload.merkleRoot,
      leaves: payload.leaves,
      color: catalogEntry?.color || 'slate',
      metadata: payload.metadata,
    };
    // Replace existing document of the same type so readiness immediately updates.
    store.vault = [doc, ...store.vault.filter((d) => d.type !== doc.type)];
    saveMockStore(store);
    return { success: true, data: doc };
  },

  async deleteVaultDoc(docId: string): Promise<ApiResponse<{ deletedId: string }>> {
    if (!USE_MOCK) {
      const { data } = await http.delete(`/api/vault/docs/${docId}`);
      return data;
    }
    await delay(180);
    const store = await loadMockStore();
    store.vault = store.vault.filter((d) => d.id !== docId);
    saveMockStore(store);
    return { success: true, data: { deletedId: docId } };
  },

  async createPass(payload: {
    eventId: string;
    merkleRoot: string;
    leaves: string[];
    proofs: Record<string, PassDocumentPayload['proof']>;
    docCiphertexts: PassDocumentPayload[];
    wrappedPassKey: string;
    salt: string;
    publicKey: string;
    signature: string;
    ttlMinutes: number;
    passId: string;
    expiresAt: string;
    demoPinHint?: string;
  }): Promise<ApiResponse<PassArtifact>> {
    if (!USE_MOCK) {
      const { data } = await http.post('/api/passes', payload);
      return data;
    }
    await delay(260);
    const store = await loadMockStore();
    const user = getCurrentMockUser();
    const event = store.events.find((e) => e.id === payload.eventId) || store.events[0];
    const shortCode = String(Math.floor(100000 + Math.random() * 900000));
    const artifact: PassArtifact = {
      id: payload.passId,
      shortCode,
      eventId: event.id,
      eventName: event.name,
      candidateId: user.id,
      candidateName: user.name,
      merkleRoot: payload.merkleRoot,
      leaves: payload.leaves,
      proofs: payload.proofs,
      docCiphertexts: payload.docCiphertexts,
      wrappedPassKey: payload.wrappedPassKey,
      salt: payload.salt,
      publicKey: payload.publicKey,
      signature: payload.signature,
      ttlMinutes: payload.ttlMinutes,
      createdAt: new Date().toISOString(),
      expiresAt: payload.expiresAt,
      revokedAt: null,
      status: 'active',
      demoPinHint: payload.demoPinHint,
    };
    store.passes = [artifact, ...store.passes];
    saveMockStore(store);
    broadcastMockEvent('pass:created', artifact);
    return { success: true, data: artifact };
  },

  async getMyPasses(): Promise<ApiResponse<PassArtifact[]>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/passes/mine');
      return data;
    }
    await delay(120);
    const store = await loadMockStore();
    const now = Date.now();
    const refreshed = store.passes.map((p) => {
      if (p.revokedAt) return { ...p, status: 'revoked' as const };
      if (new Date(p.expiresAt).getTime() <= now) return { ...p, status: 'expired' as const };
      return p;
    });
    return { success: true, data: refreshed };
  },

  async revokePass(passId: string): Promise<ApiResponse<PassArtifact>> {
    if (!USE_MOCK) {
      const { data } = await http.post(`/api/passes/${passId}/revoke`);
      return data;
    }
    await delay(220);
    const store = await loadMockStore();
    const idx = store.passes.findIndex((p) => p.id === passId);
    if (idx === -1) return { success: false, error: 'Pass not found.' };
    const updated: PassArtifact = {
      ...store.passes[idx],
      revokedAt: new Date().toISOString(),
      status: 'revoked',
    };
    store.passes[idx] = updated;

    // Mark matching check-in entries as revoked too.
    store.checkins = store.checkins.map((c) =>
      c.passId === passId ? { ...c, revoked: true } : c
    );

    const auditEntry: AuditEntry = {
      id: `aud-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      verifierName: updated.candidateName,
      verifierRole: 'Candidate (Owner)',
      candidateName: updated.candidateName,
      passShortCode: updated.shortCode,
      eventName: updated.eventName,
      action: 'REVOKED',
      documentsViewed: [],
      merkleRootShort: shortHash(updated.merkleRoot),
    };
    store.audit = [auditEntry, ...store.audit];

    saveMockStore(store);
    broadcastMockEvent('pass:revoked', { passId: updated.id, shortCode: updated.shortCode });
    return { success: true, data: updated };
  },

  async verifyPass(
    passIdOrShortCode: string,
    selectedEventId?: string,
    simulateTamper = false
  ): Promise<ApiResponse<VerificationResult>> {
    if (!USE_MOCK) {
      const { data } = await http.get(`/api/verify/${encodeURIComponent(passIdOrShortCode)}`);
      return data;
    }
    await delay(300);
    const store = await loadMockStore();
    const cleaned = passIdOrShortCode.trim();
    const pass = store.passes.find(
      (p) => p.id === cleaned || p.shortCode === cleaned
    );
    if (!pass) {
      return {
        success: false,
        error: `No pass found for code "${cleaned}". Try 842916 (PIN 2468) or generate a pass in Student App.`,
      };
    }

    const event =
      store.events.find((e) => e.id === (selectedEventId || pass.eventId)) ||
      store.events[0];

    const sigValid = await verifyPassSignature(
      {
        id: pass.id,
        eventId: pass.eventId,
        merkleRoot: pass.merkleRoot,
        expiresAt: pass.expiresAt,
      },
      pass.signature,
      pass.publicKey
    );

    const isRevoked = Boolean(pass.revokedAt) || pass.status === 'revoked';
    const isExpired = new Date(pass.expiresAt).getTime() <= Date.now();
    const rightEvent = !selectedEventId || pass.eventId === selectedEventId;

    let merkleValid = true;
    let tamperedDocId: string | null = null;
    for (let i = 0; i < pass.docCiphertexts.length; i++) {
      const doc = pass.docCiphertexts[i];
      const leafToVerify =
        simulateTamper && i === 3 ? `tampered_${doc.sha256.slice(9)}` : doc.sha256;
      const ok = await verifyProof(leafToVerify, doc.proof, pass.merkleRoot);
      if (!ok) {
        merkleValid = false;
        tamperedDocId = doc.docId;
        break;
      }
    }

    const issuerVerifiedCount = pass.docCiphertexts.filter(
      (d) => d.trustLevel === 'issuer_verified'
    ).length;
    const mandatoryRequired = event.requiredDocs.filter((r) => r.mandatory);
    const presentTypes = new Set(pass.docCiphertexts.map((d) => d.type));
    const missingMandatory = mandatoryRequired.filter((r) => !presentTypes.has(r.type));

    const checks: VerificationCheck[] = [
      {
        id: 'signature',
        label: 'Signature valid',
        detail: sigValid
          ? `ECDSA P-256 verified · ${shortHash(pass.signature)}`
          : 'Pass cryptographic signature mismatch',
        status: sigValid ? 'pass' : 'fail',
      },
      {
        id: 'event',
        label: 'Right event',
        detail: rightEvent
          ? `Bound to ${pass.eventName}`
          : `Issued for ${pass.eventName}, scanned at ${event.name}`,
        status: rightEvent ? 'pass' : 'fail',
      },
      {
        id: 'validity',
        label: 'Not expired or revoked',
        detail: isRevoked
          ? 'Pass revoked by candidate'
          : isExpired
            ? 'Pass TTL has expired'
            : `Active until ${new Date(pass.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        status: isRevoked || isExpired ? 'fail' : 'pass',
      },
      {
        id: 'merkle',
        label: 'Merkle proofs match',
        detail: merkleValid
          ? `${pass.docCiphertexts.length} leaves verified against ${shortHash(pass.merkleRoot)}`
          : 'Tamper detected: leaf hash diverged from committed root',
        status: merkleValid ? 'pass' : 'fail',
      },
      {
        id: 'issuer',
        label: 'Issuer signatures',
        detail: `${issuerVerifiedCount} issuer-verified · ${pass.docCiphertexts.length - issuerVerifiedCount} self-declared`,
        status: issuerVerifiedCount > 0 ? 'pass' : 'warn',
      },
      {
        id: 'completeness',
        label: 'Required list complete',
        detail:
          missingMandatory.length === 0
            ? `All ${mandatoryRequired.length} mandatory documents committed`
            : `Missing: ${missingMandatory.map((m) => m.label).join(', ')}`,
        status: missingMandatory.length === 0 ? 'pass' : 'warn',
      },
    ];

    const allClear = checks.every((c) => c.status !== 'fail');

    const verifier = getCurrentMockUser();
    const auditEntry: AuditEntry = {
      id: `aud-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      verifierName: verifier.name,
      verifierRole: 'Verifier · Desk 04',
      candidateName: pass.candidateName,
      passShortCode: pass.shortCode,
      eventName: pass.eventName,
      action: 'VERIFIED',
      documentsViewed: pass.docCiphertexts.slice(0, 3).map((d) => d.title),
      merkleRootShort: shortHash(pass.merkleRoot),
    };
    store.audit = [auditEntry, ...store.audit];
    saveMockStore(store);

    return {
      success: true,
      data: {
        pass,
        event,
        checks,
        allClear,
        tamperedDocId,
      },
    };
  },

  async submitDecision(
    passId: string,
    payload: { decision: DecisionStatus; flags: string[]; note: string }
  ): Promise<ApiResponse<CheckInEntry>> {
    if (!USE_MOCK) {
      const { data } = await http.post(`/api/verify/${passId}/decision`, payload);
      return data;
    }
    await delay(220);
    const store = await loadMockStore();
    const pass = store.passes.find((p) => p.id === passId);
    if (!pass) return { success: false, error: 'Pass not found.' };
    const verifier = getCurrentMockUser();

    const entry: CheckInEntry = {
      id: `chk-${Date.now().toString(36)}`,
      passId: pass.id,
      shortCode: pass.shortCode,
      eventId: pass.eventId,
      eventName: pass.eventName,
      candidateName: pass.candidateName,
      decision: payload.decision,
      flags: payload.flags,
      note: payload.note || (payload.decision === 'approved' ? 'Verified and cleared.' : 'Review logged.'),
      verifiedBy: verifier.name,
      timestamp: new Date().toISOString(),
      docsCount: pass.docCiphertexts.length,
    };

    store.checkins = [entry, ...store.checkins.filter((c) => c.passId !== pass.id)];

    const actionMap: Record<DecisionStatus, AuditEntry['action']> = {
      approved: 'APPROVED',
      flagged: 'FLAGGED',
      rejected: 'REJECTED',
    };
    const auditEntry: AuditEntry = {
      id: `aud-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      verifierName: verifier.name,
      verifierRole: 'Verifier · Desk 04',
      candidateName: pass.candidateName,
      passShortCode: pass.shortCode,
      eventName: pass.eventName,
      action: actionMap[payload.decision],
      documentsViewed: pass.docCiphertexts.map((d) => d.title).slice(0, 4),
      merkleRootShort: shortHash(pass.merkleRoot),
    };
    store.audit = [auditEntry, ...store.audit];

    saveMockStore(store);
    broadcastMockEvent('checkin:new', entry);
    return { success: true, data: entry };
  },

  async getCheckIns(eventId?: string): Promise<ApiResponse<CheckInEntry[]>> {
    if (!USE_MOCK) {
      const target = eventId || 'default';
      const { data } = await http.get(`/api/events/${target}/checkins`);
      return data;
    }
    await delay(120);
    const store = await loadMockStore();
    const list = eventId
      ? store.checkins.filter((c) => c.eventId === eventId)
      : store.checkins;
    return { success: true, data: list };
  },

  async getAuditLogs(): Promise<ApiResponse<AuditEntry[]>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/audit');
      return data;
    }
    await delay(100);
    const store = await loadMockStore();
    return { success: true, data: store.audit };
  },
};
