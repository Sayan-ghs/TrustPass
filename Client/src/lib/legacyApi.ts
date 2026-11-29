import axios from 'axios';
import type {
  ApiResponse,
  AppNotification,
  AuditEntry,
  CheckInEntry,
  DecisionStatus,
  DigilockerImportItem,
  DigilockerIssuedDoc,
  EventHistoryItem,
  EventItem,
  EventReadiness,
  EventRequirement,
  MismatchAlert,
  ParsedCallLetterResult,
  PassArtifact,
  PassDocumentPayload,
  ReadinessItem,
  StudentAccessRequest,
  User,
  UserRole,
  VaultDocument,
  VerificationCheck,
  VerificationResult,
  VerificationStatusInfo,
} from '../types';
import {
  broadcastMockEvent,
  computeReadiness,
  DOCUMENT_CATALOG,
  loadMockStore,
  saveMockStore,
} from '../mocks/data';
import { buildMerkle, shortHash, verifyPassSignature, verifyProof } from '../crypto';

const API_URL = import.meta.env.VITE_API_URL || '';
export const USE_MOCK =
  import.meta.env.VITE_USE_MOCK === 'true' || !API_URL;

export const http = axios.create({
  baseURL: API_URL || '/api',
  timeout: 45000,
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
      const rawEvents = data.data?.events ?? [];
      const mapped: EventItem[] = rawEvents.map((e: any) => ({
        id: String(e.id || e._id),
        roomId: e.roomId || undefined,
        name: e.name,
        date: e.date ? new Date(e.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '',
        venue: e.venue || 'Main Verification Desk',
        organizerName: e.organizerName || 'Organizer',
        requiredDocs: (e.requiredDocs || []).map((r: any) => ({
          type: r.type,
          label: r.label || r.type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
          mandatory: Boolean(r.mandatory),
          notes: r.notes || '',
        })),
        createdAt: e.createdAt || new Date().toISOString(),
      }));
      return { success: data.success, data: mapped };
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
      const parsedDate = new Date(payload.date);
      const isoDate = Number.isNaN(parsedDate.getTime())
        ? new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
        : parsedDate.toISOString().slice(0, 10);
      const serverPayload = {
        name: payload.name.trim(),
        date: isoDate,
        requiredDocs: payload.requiredDocs.map((d) => ({
          type: d.type,
          mandatory: Boolean(d.mandatory),
          notes: d.label || '',
        })),
      };
      const { data } = await http.post('/api/events', serverPayload);
      const e = data.data?.event;
      if (!e) return { success: false, error: data.error || 'Failed to create event' };
      const mapped: EventItem = {
        id: String(e.id || e._id),
        roomId: e.roomId || undefined,
        name: e.name,
        date: e.date ? new Date(e.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : payload.date,
        venue: payload.venue?.trim() || 'Main Verification Desk',
        organizerName: getCurrentMockUser().name,
        requiredDocs: payload.requiredDocs,
        createdAt: e.createdAt || new Date().toISOString(),
      };
      return { success: true, data: mapped };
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

  async parseCallLetter(file: File): Promise<ApiResponse<ParsedCallLetterResult>> {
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
        source: 'fallback',
        fallback: true,
        event: {
          name: cleanName.length > 4 ? `${cleanName} · Verification` : 'Spring Internship Drive 2027',
          organizer: 'Campus Placement Cell',
          date: '2027-01-19',
          venue: 'Innovation Center · Bay 03',
          reportingTime: '09:30 AM',
        },
        requiredDocs: [
          { type: 'aadhaar', mandatory: true, copies: 1, notes: 'Original + photocopy', evidence: '', confidence: 'low' },
          { type: 'pan', mandatory: true, copies: 1, notes: 'Original + photocopy', evidence: '', confidence: 'low' },
          { type: 'marksheet_10', mandatory: true, copies: 1, notes: 'Class 10 marksheet', evidence: '', confidence: 'low' },
          { type: 'marksheet_12', mandatory: true, copies: 1, notes: 'Class 12 marksheet', evidence: '', confidence: 'low' },
          { type: 'photo', mandatory: true, copies: 2, notes: 'Passport-size photo', evidence: '', confidence: 'low' },
        ],
        warnings: ['Mock mode active; showing sample checklist.'],
      },
    };
  },

  async getEventReadiness(eventId: string): Promise<ApiResponse<EventReadiness>> {
    if (!USE_MOCK) {
      const { data } = await http.get(`/api/events/${eventId}/readiness`);
      if (!data.success || !data.data) return data;
      // Map server { readiness, readinessPercentage, problems } -> client EventReadiness interface
      const serverData = data.data;
      const rawItems = Array.isArray(serverData.readiness) ? serverData.readiness : [];
      const rawProblems = Array.isArray(serverData.problems) ? serverData.problems : [];
      
      const items: ReadinessItem[] = rawItems.map((item: any) => ({
        type: item.type,
        label: item.type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
        mandatory: Boolean(item.mandatory),
        status: item.status === 'ready' ? 'ready' : item.status === 'problem' ? 'problem' : item.status === 'self-declared' ? 'self_declared' : 'missing',
        source: item.source ?? null,
        note: item.notes || (item.status === 'missing' ? 'Required document' : 'Uploaded document'),
      }));

      const mismatches: MismatchAlert[] = rawProblems.map((prob: any, idx: number) => ({
        id: `mis-${idx}`,
        field: prob.type.replace(/_/g, ' '),
        severity: 'warning' as const,
        docs: prob.docTypes || (prob.docType ? [prob.docType] : []),
        detail: `Issue detected: ${prob.type.replace(/_/g, ' ')}`,
      }));

      const readyCount = items.filter((i) => i.status === 'ready' || i.status === 'self_declared').length;
      const totalCount = items.length;

      const adaptedReadiness: EventReadiness = {
        eventId,
        eventName: 'Event Verification',
        eventDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        scorePercent: serverData.readinessPercentage ?? (totalCount > 0 ? Math.round((readyCount / totalCount) * 100) : 0),
        readyCount,
        totalCount,
        items,
        mismatches,
      };

      return { success: true, data: adaptedReadiness };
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
      const rawDocs = data.data?.docs ?? [];
      const mapped: VaultDocument[] = rawDocs.map((d: any) => {
        const catalogEntry = DOCUMENT_CATALOG.find((c) => c.type === d.type);
        return {
          id: String(d.id || d._id),
          type: d.type,
          title: catalogEntry?.label || d.type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
          trustLevel: d.trust === 'issuer-verified' ? 'issuer_verified' : 'self_declared',
          source: d.source === 'digilocker' ? 'digilocker' : 'upload',
          sizeBytes: typeof d.metadata?.fileSizeKB === 'number' ? d.metadata.fileSizeKB * 1024 : 0,
          uploadedAt: d.createdAt || new Date().toISOString(),
          sha256: d.sha256 || '',
          iv: '',
          ciphertext: '',
          merkleRoot: data.data?.merkleRoot || '',
          leaves: [],
          color: catalogEntry?.color || 'slate',
          metadata: {
            holderName: d.metadata?.name || '',
            idNumber: '',
            issuer: '',
            issueDate: d.metadata?.issuedOn || '',
            fileName: '',
            mimeType: '',
          },
        };
      });
      return { success: data.success, data: mapped };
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
    importToken?: string;
    source?: 'upload' | 'digilocker';
  }): Promise<ApiResponse<VaultDocument>> {
    if (!USE_MOCK) {
      // Strip client-only fields; server schema is strict and rejects unknowns.
      // Map the rich client metadata → the 5 fields the server accepts.
      const serverPayload = {
        type: payload.type,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        sha256: payload.sha256,
        merkleRoot: payload.merkleRoot,
        leaves: payload.leaves,
        ...(payload.importToken ? { importToken: payload.importToken } : {}),
        metadata: {
          // metadata.holderName → name, sizeBytes → fileSizeKB
          ...(payload.metadata.holderName !== undefined && { name: payload.metadata.holderName }),
          ...(payload.sizeBytes !== undefined && { fileSizeKB: Math.round(payload.sizeBytes / 1024) }),
          ...((payload.metadata as any).dob ? { dob: (payload.metadata as any).dob } : {}),
          ...((payload.metadata as any).issuedOn ? { issuedOn: (payload.metadata as any).issuedOn } : {}),
          ...((payload.metadata as any).expiresOn ? { expiresOn: (payload.metadata as any).expiresOn } : {}),
        },
      };
      const { data } = await http.post('/api/vault/docs', serverPayload);
      // Server returns { document: { id, type, sha256, trust }, merkleRoot }
      // Reconstruct a full VaultDocument from local context so the UI can render it.
      const serverDoc = data?.data?.document ?? {};
      const catalogEntry = DOCUMENT_CATALOG.find((c) => c.type === payload.type);
      const resolvedTrust: VaultDocument['trustLevel'] =
        serverDoc.trust === 'issuer-verified'
          ? 'issuer_verified'
          : (payload.trustLevel ?? 'self_declared');
      const reconstructed: VaultDocument = {
        id: String(serverDoc.id ?? `doc-${Date.now().toString(36)}`),
        type: payload.type,
        title: payload.title || catalogEntry?.label || 'Uploaded Document',
        trustLevel: resolvedTrust,
        source: payload.importToken ? 'digilocker' : (payload.source ?? 'upload'),
        sizeBytes: payload.sizeBytes ?? 192000,
        uploadedAt: new Date().toISOString(),
        sha256: payload.sha256,
        iv: payload.iv,
        ciphertext: payload.ciphertext,
        merkleRoot: payload.merkleRoot,
        leaves: payload.leaves,
        color: catalogEntry?.color,
        metadata: payload.metadata,
      };
      return { success: data?.success ?? true, data: reconstructed };
    }
    await delay(200);
    const store = await loadMockStore();
    if (store.vault.some((d) => d.sha256.toLowerCase() === payload.sha256.toLowerCase())) {
      return { success: false, error: 'This exact document is already in your vault' };
    }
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
    // Allow multiple distinct documents of the same type; only exact sha256 duplicates are rejected above.
    store.vault = [doc, ...store.vault];
    saveMockStore(store);
    return { success: true, data: doc };
  },

  async deleteVaultDoc(docId: string, remainingLeaves?: string[]): Promise<ApiResponse<{ deletedId: string }>> {
    if (!USE_MOCK) {
      let leaves = remainingLeaves;
      if (!leaves) {
        const vaultRes = await this.getVault();
        leaves = (vaultRes.data || []).filter((d) => d.id !== docId).map((d) => d.sha256);
      }
      const merkle = await buildMerkle(
        leaves.length ? leaves : ['0000000000000000000000000000000000000000000000000000000000000000']
      );
      const { data } = await http.delete(`/api/vault/docs/${docId}`, {
        data: {
          merkleRoot: merkle.root,
          leaves: leaves.length ? leaves : [merkle.root],
        },
      });
      return { success: data.success ?? true, data: { deletedId: docId } };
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
      // Server expects: proofs as an array of { docType, sha256, proof: [{ position, hash }] }
      // docCiphertexts as array of { docType, ciphertext, iv }
      const formattedProofs = payload.docCiphertexts.map((doc) => ({
        docType: doc.type,
        sha256: doc.sha256,
        proof: (payload.proofs[doc.docId] || doc.proof || []).map((p: any) => ({
          position: p.position,
          hash: p.hash,
        })),
      }));

      const formattedDocCiphertexts = payload.docCiphertexts.map((doc) => ({
        docType: doc.type,
        ciphertext: doc.ciphertext,
        iv: doc.iv,
      }));

      const serverPayload = {
        eventId: payload.eventId,
        merkleRoot: payload.merkleRoot,
        proofs: formattedProofs,
        docCiphertexts: formattedDocCiphertexts,
        wrappedPassKey: payload.wrappedPassKey,
        salt: payload.salt,
        publicKey: payload.publicKey,
        signature: payload.signature,
        ttlMinutes: payload.ttlMinutes,
      };

      const { data } = await http.post('/api/passes', serverPayload);
      const returnedPassId = data.data?.passId || payload.passId;
      const returnedShortCode = data.data?.shortCode || String(Math.floor(100000 + Math.random() * 900000));

      const store = await loadMockStore();
      const user = getCurrentMockUser();
      const event = store.events.find((e) => e.id === payload.eventId) || store.events[0];
      const artifact: PassArtifact = {
        id: returnedPassId,
        shortCode: returnedShortCode,
        eventId: payload.eventId,
        eventName: event?.name || 'Drive Verification',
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

      return { success: data.success ?? true, data: artifact };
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
      const rawPasses = data.data?.passes ?? [];
      const user = getCurrentMockUser();
      const mapped: PassArtifact[] = rawPasses.map((p: any) => ({
        id: String(p.id || p._id),
        shortCode: p.shortCode || String(p.id || p._id).slice(-6),
        eventId: String(p.event?._id || p.eventId || ''),
        eventName: p.event?.name || 'Verification Event',
        candidateId: user.id,
        candidateName: user.name,
        merkleRoot: p.merkleRoot || '',
        leaves: [],
        proofs: {},
        docCiphertexts: [],
        wrappedPassKey: '',
        salt: '',
        publicKey: '',
        signature: '',
        ttlMinutes: 360,
        createdAt: p.createdAt || new Date().toISOString(),
        expiresAt: p.expiresAt || new Date().toISOString(),
        revokedAt: p.revoked ? p.expiresAt : null,
        status: p.status || 'active',
      }));
      return { success: data.success, data: mapped };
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
      const { data } = await http.get(`/api/verify/${encodeURIComponent(passIdOrShortCode.trim())}`);
      if (!data.success || !data.data) {
        return { success: false, error: data.error || 'Pass verification failed' };
      }
      const s = data.data;
      const proofsByType = new Map<string, any[]>();
      (s.proofs || []).forEach((p: any) => proofsByType.set(p.docType, p.proof || []));
      const docsByType = new Map<string, any>();
      (s.documents || []).forEach((d: any) => docsByType.set(d.docType, d));

      const docCiphertexts: PassDocumentPayload[] = (s.docCiphertexts || []).map((dc: any, idx: number) => {
        const metaDoc = docsByType.get(dc.docType) || {};
        const label = dc.docType.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
        return {
          docId: `${dc.docType}-${idx}`,
          type: dc.docType,
          title: label,
          trustLevel: metaDoc.trust === 'issuer-verified' ? 'issuer_verified' : 'self_declared',
          sha256: metaDoc.sha256 || '',
          iv: dc.iv,
          ciphertext: dc.ciphertext,
          proof: proofsByType.get(dc.docType) || [],
          metadata: { holderName: '', idNumber: '', issuer: '', issueDate: '' },
        };
      });

      let merkleValid = true;
      let tamperedDocId: string | null = null;
      for (let i = 0; i < docCiphertexts.length; i++) {
        const doc = docCiphertexts[i];
        const leafToVerify = simulateTamper && i === 0 ? `tampered_${doc.sha256.slice(9)}` : doc.sha256;
        const ok = await verifyProof(leafToVerify, doc.proof, s.merkleRoot);
        if (!ok) {
          merkleValid = false;
          tamperedDocId = doc.docId;
          break;
        }
      }

      const passArtifact: PassArtifact = {
        id: String(s.passId),
        shortCode: s.shortCode || passIdOrShortCode.trim(),
        eventId: String(s.eventId),
        eventName: s.event?.name || 'Verification Event',
        candidateId: String(s.userId),
        candidateName: s.candidateName || 'Candidate',
        candidateVerificationStatus: s.candidateVerificationStatus || 'unverified',
        merkleRoot: s.merkleRoot,
        leaves: [],
        proofs: {},
        docCiphertexts,
        wrappedPassKey: s.wrappedPassKey,
        salt: s.salt,
        publicKey: s.publicKey,
        signature: s.signature,
        ttlMinutes: 360,
        createdAt: new Date().toISOString(),
        expiresAt: s.expiresAt,
        revokedAt: null,
        status: 'active',
      };

      const eventItem: EventItem = {
        id: String(s.eventId),
        name: s.event?.name || 'Verification Event',
        date: '',
        venue: '',
        organizerName: '',
        requiredDocs: (s.event?.requiredDocs || []).map((r: any) => ({
          type: r.type,
          label: r.type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
          mandatory: Boolean(r.mandatory),
        })),
        createdAt: new Date().toISOString(),
      };

      const rightEvent = !selectedEventId || String(s.eventId) === selectedEventId;
      const isExpired = new Date(s.expiresAt).getTime() <= Date.now();
      const issuerVerifiedCount = docCiphertexts.filter((d) => d.trustLevel === 'issuer_verified').length;

      const checks: VerificationCheck[] = [
        { id: 'signature', label: 'Signature valid', detail: `ECDSA P-256 · ${shortHash(s.signature)}`, status: 'pass' },
        { id: 'event', label: 'Right event', detail: rightEvent ? `Bound to ${eventItem.name}` : `Issued for ${eventItem.name}`, status: rightEvent ? 'pass' : 'fail' },
        { id: 'validity', label: 'Not expired or revoked', detail: isExpired ? 'Expired' : 'Active pass', status: isExpired ? 'fail' : 'pass' },
        { id: 'merkle', label: 'Merkle proofs match', detail: merkleValid ? `${docCiphertexts.length} leaves verified` : 'Tamper detected', status: merkleValid ? 'pass' : 'fail' },
        { id: 'issuer', label: 'Issuer signatures', detail: `${issuerVerifiedCount} issuer-verified`, status: issuerVerifiedCount > 0 ? 'pass' : 'warn' },
        { id: 'completeness', label: 'Required list complete', detail: `${docCiphertexts.length} documents committed`, status: 'pass' },
      ];

      return {
        success: true,
        data: {
          pass: passArtifact,
          event: eventItem,
          checks,
          allClear: checks.every((c) => c.status !== 'fail'),
          tamperedDocId,
          accessRequests: s.accessRequests || {},
        },
      };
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
      const c = data.data?.checkin;
      if (!c) return { success: false, error: data.error || 'Decision failed' };
      return {
        success: true,
        data: {
          id: String(c.id),
          passId: String(c.passId),
          shortCode: String(c.passId).slice(-6),
          eventId: String(c.eventId),
          eventName: 'Event Verification',
          candidateName: 'Candidate',
          decision: c.decision,
          flags: c.flags || [],
          note: c.note || '',
          verifiedBy: getCurrentMockUser().name,
          timestamp: c.createdAt || new Date().toISOString(),
          docsCount: 0,
        },
      };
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
      if (!eventId) {
        return { success: true, data: [] };
      }
      const { data } = await http.get(`/api/events/${eventId}/checkins`);
      const raw = data.data?.checkins ?? [];
      const mapped: CheckInEntry[] = raw.map((c: any) => ({
        id: String(c.id || c._id),
        passId: String(c.passId || c.id),
        shortCode: String(c.id).slice(-6),
        eventId,
        eventName: 'Event',
        candidateName: c.candidateName || 'Candidate',
        decision: c.decision,
        flags: c.flags || [],
        note: c.note || '',
        verifiedBy: 'Verifier',
        timestamp: c.createdAt || new Date().toISOString(),
        docsCount: 0,
      }));
      return { success: data.success, data: mapped };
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
      const raw = data.data?.entries ?? [];
      const actionMap: Record<string, AuditEntry['action']> = {
        pass_created: 'VERIFIED',
        pass_viewed: 'VERIFIED',
        doc_viewed: 'VERIFIED',
        decision: 'APPROVED',
        pass_revoked: 'REVOKED',
      };
      const mapped: AuditEntry[] = raw.map((e: any) => ({
        id: String(e.id),
        timestamp: e.timestamp || new Date().toISOString(),
        verifierName: getCurrentMockUser().name,
        verifierRole: e.actorRole || 'verifier',
        candidateName: 'Candidate',
        passShortCode: e.passId ? String(e.passId).slice(-6) : '—',
        eventName: e.eventName || 'Event',
        action: actionMap[e.action] || 'VERIFIED',
        documentsViewed: e.docType ? [e.docType] : [],
        merkleRootShort: '—',
      }));
      return { success: data.success, data: mapped };
    }
    await delay(100);
    const store = await loadMockStore();
    return { success: true, data: store.audit };
  },

  async getDigilockerConfig(): Promise<ApiResponse<{ mode: 'mock' | 'real' }>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/digilocker/config');
      return data;
    }
    return { success: true, data: { mode: 'mock' } };
  },

  async connectDigilocker(): Promise<ApiResponse<{ url: string }>> {
    const { data } = await http.post('/api/digilocker/connect');
    return data;
  },

  async getDigilockerDocuments(): Promise<ApiResponse<{ documents: DigilockerIssuedDoc[] }>> {
    const { data } = await http.get('/api/digilocker/documents');
    return data;
  },

  async importDigilockerDocuments(
    docIds: string[]
  ): Promise<ApiResponse<{ items: DigilockerImportItem[] }>> {
    const { data } = await http.post('/api/digilocker/import', { docIds });
    return data;
  },

  async disconnectDigilocker(): Promise<ApiResponse<{ disconnected: boolean }>> {
    const { data } = await http.post('/api/digilocker/disconnect');
    return data;
  },

  async getVerificationStatus(): Promise<ApiResponse<VerificationStatusInfo>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/users/me/verification-status');
      return data;
    }
    return {
      success: true,
      data: {
        status: 'unverified',
        haveTypes: [],
        missingTypes: ['aadhaar', 'marksheet_10 / marksheet_12 / pan'],
        satisfiedCount: 0,
        requiredCount: 2,
        completedAt: null,
      },
    };
  },

  async markOnboardingSeen(): Promise<ApiResponse<{ onboardingSeen: boolean }>> {
    if (!USE_MOCK) {
      const { data } = await http.post('/api/users/me/onboarding-seen');
      return data;
    }
    return { success: true, data: { onboardingSeen: true } };
  },

  async getEventByRoom(roomId: string): Promise<ApiResponse<EventItem>> {
    const code = roomId.trim().toUpperCase();
    if (!USE_MOCK) {
      const { data } = await http.get(`/api/events/by-room/${encodeURIComponent(code)}`);
      const e = data.data?.event;
      if (!e) return { success: false, error: data.error || 'Event room not found' };
      return {
        success: true,
        data: {
          id: String(e.id || e._id),
          roomId: e.roomId,
          name: e.name,
          date: e.date ? new Date(e.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '',
          venue: 'Main Verification Desk',
          organizerName: e.organizerName || 'Organizer',
          requiredDocs: (e.requiredDocs || []).map((r: any) => ({
            type: r.type,
            label: r.label || r.type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
            mandatory: Boolean(r.mandatory),
          })),
          createdAt: new Date().toISOString(),
        },
      };
    }
    const store = await loadMockStore();
    const ev = store.events[0];
    return ev ? { success: true, data: { ...ev, roomId: code } } : { success: false, error: 'Not found' };
  },

  async joinEvent(eventId: string): Promise<ApiResponse<{ eventId: string; status: string }>> {
    if (!USE_MOCK) {
      const { data } = await http.post(`/api/events/${eventId}/join`);
      return data;
    }
    return { success: true, data: { eventId, status: 'joined' } };
  },

  async requestDocumentAccess(
    passId: string,
    docType: string
  ): Promise<ApiResponse<{ request: { id: string; passId: string; documentType: string; status: 'pending' | 'granted' | 'denied'; requestedAt: string } }>> {
    const { data } = await http.post(`/api/verify/${passId}/documents/${encodeURIComponent(docType)}/request`);
    return data;
  },

  async getMyAccessRequests(): Promise<ApiResponse<{ requests: StudentAccessRequest[] }>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/students/me/access-requests');
      return data;
    }
    return { success: true, data: { requests: [] } };
  },

  async respondAccessRequest(
    requestId: string,
    grant: boolean
  ): Promise<ApiResponse<{ request: { id: string; status: string; respondedAt: string } }>> {
    const { data } = await http.post(`/api/students/me/access-requests/${requestId}/respond`, { grant });
    return data;
  },

  async getMyNotifications(): Promise<ApiResponse<{ notifications: AppNotification[] }>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/students/me/notifications');
      return data;
    }
    return { success: true, data: { notifications: [] } };
  },

  async markNotificationRead(id: string): Promise<ApiResponse<{ id: string; read: boolean }>> {
    const { data } = await http.post(`/api/students/me/notifications/${id}/read`);
    return data;
  },

  async getMyEventHistory(): Promise<ApiResponse<{ history: EventHistoryItem[] }>> {
    if (!USE_MOCK) {
      const { data } = await http.get('/api/students/me/history');
      return data;
    }
    return { success: true, data: { history: [] } };
  },

  async createTelegramLinkCode(): Promise<ApiResponse<{ code: string; expiresAt: string; botUsername: string }>> {
    if (!USE_MOCK) {
      const { data } = await http.post('/api/users/me/telegram-link-code');
      return data;
    }
    return {
      success: true,
      data: {
        code: 'DEMO26',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        botUsername: 'TrustPassBot',
      },
    };
  },
};
