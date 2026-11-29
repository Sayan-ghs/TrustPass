import type {
  AuditEntry,
  CheckInEntry,
  EventItem,
  EventReadiness,
  MismatchAlert,
  PassArtifact,
  PassDocumentPayload,
  ReadinessItem,
  User,
  VaultDocument,
} from '../types';
import {
  buildMerkle,
  encrypt,
  generatePassKey,
  hash,
  shortHash,
  signPass,
  wrapKey,
} from '../crypto';

const STORAGE_KEY = 'trustpass_mock_store_v1';
export const BROADCAST_CHANNEL_NAME = 'trustpass-live-events';

export interface MockStoreState {
  users: Record<string, User>;
  events: EventItem[];
  vault: VaultDocument[];
  passes: PassArtifact[];
  checkins: CheckInEntry[];
  audit: AuditEntry[];
}

export const DOCUMENT_CATALOG: Array<{
  type: string;
  label: string;
  defaultIssuer: string;
  trustLevel: 'issuer_verified' | 'self_declared';
  color: VaultDocument['color'];
}> = [
  { type: 'aadhaar', label: 'Aadhaar Card', defaultIssuer: 'UIDAI DigiLocker', trustLevel: 'issuer_verified', color: 'slate' },
  { type: 'pan', label: 'PAN Card', defaultIssuer: 'Income Tax Dept', trustLevel: 'issuer_verified', color: 'teal' },
  { type: 'marksheet_10', label: 'Class 10 Marksheet', defaultIssuer: 'CBSE Academic Repo', trustLevel: 'issuer_verified', color: 'sage' },
  { type: 'marksheet_12', label: 'Class 12 Marksheet', defaultIssuer: 'CBSE Academic Repo', trustLevel: 'issuer_verified', color: 'violet' },
  { type: 'degree_certificate', label: 'Degree / Semester Transcript', defaultIssuer: 'NIT Academic Cell', trustLevel: 'issuer_verified', color: 'graphite' },
  { type: 'photo', label: 'Passport Photo', defaultIssuer: 'Self uploaded', trustLevel: 'self_declared', color: 'rust' },
  { type: 'passport', label: 'Passport', defaultIssuer: 'MEA India', trustLevel: 'issuer_verified', color: 'slate' },
  { type: 'driving_license', label: 'Driving Licence', defaultIssuer: 'MoRTH DigiLocker', trustLevel: 'issuer_verified', color: 'teal' },
  { type: 'call_letter', label: 'Drive Call Letter', defaultIssuer: 'Placement Cell', trustLevel: 'issuer_verified', color: 'mustard' },
  { type: 'resume', label: 'Verified Resume', defaultIssuer: 'Self uploaded', trustLevel: 'self_declared', color: 'rose' },
  { type: 'admit_card', label: 'Admit Card', defaultIssuer: 'Exam Board', trustLevel: 'self_declared', color: 'mustard' },
  { type: 'bonafide', label: 'Bonafide Certificate', defaultIssuer: 'Institution Head', trustLevel: 'self_declared', color: 'sage' },
  { type: 'domicile', label: 'Domicile Certificate', defaultIssuer: 'State Revenue Dept', trustLevel: 'self_declared', color: 'violet' },
  { type: 'medical', label: 'Medical Fitness Certificate', defaultIssuer: 'Medical Officer', trustLevel: 'self_declared', color: 'rose' },
  { type: 'ncc_certificate', label: 'NCC Certificate', defaultIssuer: 'NCC Directorate', trustLevel: 'self_declared', color: 'sage' },
  { type: 'experience_certificate', label: 'Experience Certificate', defaultIssuer: 'Employer', trustLevel: 'self_declared', color: 'graphite' },
  { type: 'other', label: 'Other Document', defaultIssuer: 'Self uploaded', trustLevel: 'self_declared', color: 'slate' },
];

const INITIAL_EVENTS: EventItem[] = [
  {
    id: 'evt-campus-2026',
    name: 'Campus Placement Drive',
    date: '12 Dec 2026',
    venue: 'Auditorium Hall B · Desk 04',
    organizerName: 'Placement Cell · NIT',
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    requiredDocs: [
      { type: 'aadhaar', label: 'Aadhaar Card', mandatory: true, issuerPreferred: true },
      { type: 'pan', label: 'PAN Card', mandatory: true, issuerPreferred: true },
      { type: 'class_10', label: 'Class 10 Marksheet', mandatory: true, issuerPreferred: true },
      { type: 'class_12', label: 'Class 12 Marksheet', mandatory: true, issuerPreferred: true },
      { type: 'degree_transcript', label: 'Semester 7 Transcript', mandatory: true, issuerPreferred: true },
      { type: 'passport_photo', label: 'Passport Photo', mandatory: true, issuerPreferred: false },
      { type: 'call_letter', label: 'Drive Call Letter', mandatory: true, issuerPreferred: true },
      { type: 'resume', label: 'Verified Resume', mandatory: true, issuerPreferred: false },
      { type: 'college_id', label: 'Institute ID Card', mandatory: false, issuerPreferred: true },
    ],
  },
  {
    id: 'evt-grad-admit',
    name: 'M.Tech Admissions Counseling',
    date: '18 Dec 2026',
    venue: 'Senate Block · Room 201',
    organizerName: 'Admissions Office',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    requiredDocs: [
      { type: 'aadhaar', label: 'Aadhaar Card', mandatory: true, issuerPreferred: true },
      { type: 'class_10', label: 'Class 10 Marksheet', mandatory: true, issuerPreferred: true },
      { type: 'class_12', label: 'Class 12 Marksheet', mandatory: true, issuerPreferred: true },
      { type: 'degree_transcript', label: 'Semester 7 Transcript', mandatory: true, issuerPreferred: true },
      { type: 'passport_photo', label: 'Passport Photo', mandatory: true, issuerPreferred: false },
      { type: 'noc_letter', label: 'Internship NOC', mandatory: false, issuerPreferred: false },
    ],
  },
];

const INITIAL_VAULT: VaultDocument[] = [
  {
    id: 'doc-aadhaar',
    type: 'aadhaar',
    title: 'Aadhaar Card',
    trustLevel: 'issuer_verified',
    sizeBytes: 318400,
    uploadedAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    sha256: 'a3f92c817b4e1190c52d98fe12c8d3017a0e4f281b9c6e1f2d9b8c7a3f90e71c',
    iv: 'bW9ja19pdl8wMDAwMQ==',
    ciphertext: 'bW9ja19jaXBoZXJfYWFkaGFhcg==',
    color: 'slate',
    metadata: {
      holderName: 'Aarav Sharma',
      idNumber: 'XXXX-XXXX-4821',
      issuer: 'UIDAI DigiLocker',
      issueDate: '14 Mar 2022',
      fileName: 'aadhaar_verified.pdf',
      mimeType: 'application/pdf',
      previewSummary: 'Verified identity · DOB 19/08/2004 · Bengaluru, KA',
    },
  },
  {
    id: 'doc-pan',
    type: 'pan',
    title: 'PAN Card',
    trustLevel: 'issuer_verified',
    sizeBytes: 242100,
    uploadedAt: new Date(Date.now() - 86400000 * 7).toISOString(),
    sha256: '71bd90c42a881e6f400c39a7d4a588e1c8910b4c14e92a77c0918432ab8f5d11',
    iv: 'bW9ja19pdl8wMDAwMg==',
    ciphertext: 'bW9ja19jaXBoZXJfcGFu',
    color: 'teal',
    metadata: {
      holderName: 'Aarav Sharma',
      idNumber: 'EPKPS7419K',
      issuer: 'Income Tax Dept',
      issueDate: '02 Sep 2023',
      fileName: 'pan_epkps7419k.pdf',
      mimeType: 'application/pdf',
      previewSummary: 'Permanent Account Number · Father: Rajesh Sharma',
    },
  },
  {
    id: 'doc-class10',
    type: 'class_10',
    title: 'Class 10 Marksheet',
    trustLevel: 'issuer_verified',
    sizeBytes: 512900,
    uploadedAt: new Date(Date.now() - 86400000 * 6).toISOString(),
    sha256: '48ce1190fa7732b51e4c92d8f0142a7c891b3e5d77a2198c002f6a18cd52e904',
    iv: 'bW9ja19pdl8wMDAwMw==',
    ciphertext: 'bW9ja19jaXBoZXJfMTA=',
    color: 'sage',
    metadata: {
      holderName: 'Aarav Sharma',
      idNumber: 'CBSE-2020-88412',
      issuer: 'CBSE Academic Repo',
      issueDate: '15 Jul 2020',
      fileName: 'cbse_class10_marksheet.pdf',
      mimeType: 'application/pdf',
      previewSummary: 'Aggregate 96.4% · Roll No 16244091 · Digitally signed',
    },
  },
  {
    id: 'doc-class12',
    type: 'class_12',
    title: 'Class 12 Marksheet',
    trustLevel: 'issuer_verified',
    sizeBytes: 498200,
    uploadedAt: new Date(Date.now() - 86400000 * 6).toISOString(),
    sha256: '9c02d4e881a5f72310b4c6e911d2a770b4c189f3a2e65d0891c472ab3e10f822',
    iv: 'bW9ja19pdl8wMDAwNA==',
    ciphertext: 'bW9ja19jaXBoZXJfMTI=',
    color: 'violet',
    metadata: {
      holderName: 'Aarav K. Sharma',
      idNumber: 'CBSE-2022-41907',
      issuer: 'CBSE Academic Repo',
      issueDate: '22 Jul 2022',
      fileName: 'cbse_class12_marksheet.pdf',
      mimeType: 'application/pdf',
      previewSummary: 'PCM Aggregate 95.8% · Middle initial "K." present',
    },
  },
  {
    id: 'doc-transcript',
    type: 'degree_transcript',
    title: 'Semester 7 Transcript',
    trustLevel: 'issuer_verified',
    sizeBytes: 641000,
    uploadedAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    sha256: '51fa08c32e9177d4b2081c6f93e4110b7d82a914c6e5502f81b394d2e7c109a3',
    iv: 'bW9ja19pdl8wMDAwNQ==',
    ciphertext: 'bW9ja19jaXBoZXJfdHJhbnNjcmlwdA==',
    color: 'graphite',
    metadata: {
      holderName: 'Aarav Sharma',
      idNumber: '22CS10048',
      issuer: 'NIT Academic Cell',
      issueDate: '19 Nov 2026',
      fileName: 'sem7_cgpa_transcript.pdf',
      mimeType: 'application/pdf',
      previewSummary: 'B.Tech CSE · CGPA 8.94 · Zero active backlogs',
    },
  },
  {
    id: 'doc-photo',
    type: 'passport_photo',
    title: 'Passport Photo',
    trustLevel: 'self_declared',
    sizeBytes: 184320,
    uploadedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    sha256: 'e71c44b29a0831d6f5c2198a47b0d319c6e842f1a0957d2c3b4810e6f9a251d4',
    iv: 'bW9ja19pdl8wMDAwNg==',
    ciphertext: 'bW9ja19jaXBoZXJfcGhvdG8=',
    color: 'rust',
    metadata: {
      holderName: 'Aarav Sharma',
      idNumber: 'IMG-600x600',
      issuer: 'Self uploaded',
      issueDate: '24 Nov 2026',
      fileName: 'passport_photo_studio.jpg',
      mimeType: 'image/jpeg',
      dimensions: '600 × 600 px · 180 KB',
      previewSummary: 'White backdrop · 35×45 mm equivalent · Compliant',
    },
  },
  {
    id: 'doc-call-letter',
    type: 'call_letter',
    title: 'Drive Call Letter',
    trustLevel: 'issuer_verified',
    sizeBytes: 276500,
    uploadedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    sha256: '2d8a64c19f0b3e7715a8d42c90e6f13b82c741a9e50d28b6f3149c7e2a058b1f',
    iv: 'bW9ja19pdl8wMDAwNw==',
    ciphertext: 'bW9ja19jaXBoZXJfY2FsbA==',
    color: 'mustard',
    metadata: {
      holderName: 'Aarav Sharma',
      idNumber: 'INV-2026-0419',
      issuer: 'Placement Cell',
      issueDate: '25 Nov 2026',
      fileName: 'campus_drive_call_letter.pdf',
      mimeType: 'application/pdf',
      previewSummary: 'Slot 09:30 AM · Desk 04 · Bring original ID if asked',
    },
  },
  {
    id: 'doc-resume',
    type: 'resume',
    title: 'Verified Resume',
    trustLevel: 'self_declared',
    sizeBytes: 198600,
    uploadedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    sha256: '8f31c5a20d7e4918b62c30f1a94d72e5c108b493f6a27d5e810c4b29d7f36a0e',
    iv: 'bW9ja19pdl8wMDAwOA==',
    ciphertext: 'bW9ja19jaXBoZXJfcmVzdW1l',
    color: 'rose',
    metadata: {
      holderName: 'Aarav Sharma',
      idNumber: 'REV-2026.4',
      issuer: 'Self uploaded',
      issueDate: '26 Nov 2026',
      fileName: 'aarav_sharma_resume.pdf',
      mimeType: 'application/pdf',
      previewSummary: '1-page technical CV · Projects & internships signed',
    },
  },
];

const INITIAL_CHECKINS: CheckInEntry[] = [
  {
    id: 'chk-101',
    passId: 'pass-priya-01',
    shortCode: '482910',
    eventId: 'evt-campus-2026',
    eventName: 'Campus Placement Drive',
    candidateName: 'Priya Nair',
    decision: 'approved',
    flags: [],
    note: 'All 9 proofs verified against issuer keys.',
    verifiedBy: 'Meera Krishnan',
    timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    docsCount: 9,
  },
  {
    id: 'chk-102',
    passId: 'pass-rohan-02',
    shortCode: '739204',
    eventId: 'evt-campus-2026',
    eventName: 'Campus Placement Drive',
    candidateName: 'Rohan Verma',
    decision: 'flagged',
    flags: ['Name middle initial differs on Class 12 marksheet'],
    note: 'Verify original certificate at desk 2.',
    verifiedBy: 'Meera Krishnan',
    timestamp: new Date(Date.now() - 1000 * 60 * 11).toISOString(),
    docsCount: 8,
  },
  {
    id: 'chk-103',
    passId: 'pass-ananya-03',
    shortCode: '615048',
    eventId: 'evt-campus-2026',
    eventName: 'Campus Placement Drive',
    candidateName: 'Ananya Deshmukh',
    decision: 'approved',
    flags: [],
    note: 'Clean Merkle proof · instant desk clearance.',
    verifiedBy: 'Siddharth Rao',
    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    docsCount: 9,
  },
];

const INITIAL_AUDIT: AuditEntry[] = [
  {
    id: 'aud-01',
    timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    verifierName: 'Meera Krishnan',
    verifierRole: 'Lead Verifier · Desk 04',
    candidateName: 'Priya Nair',
    passShortCode: '482910',
    eventName: 'Campus Placement Drive',
    action: 'APPROVED',
    documentsViewed: ['Aadhaar Card', 'PAN Card', 'Semester 7 Transcript'],
    merkleRootShort: 'c91a…4b2f',
  },
  {
    id: 'aud-02',
    timestamp: new Date(Date.now() - 1000 * 60 * 11).toISOString(),
    verifierName: 'Meera Krishnan',
    verifierRole: 'Lead Verifier · Desk 04',
    candidateName: 'Rohan Verma',
    passShortCode: '739204',
    eventName: 'Campus Placement Drive',
    action: 'FLAGGED',
    documentsViewed: ['Class 12 Marksheet', 'Aadhaar Card'],
    merkleRootShort: '8e04…d19a',
  },
  {
    id: 'aud-03',
    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    verifierName: 'Siddharth Rao',
    verifierRole: 'Verifier · Desk 02',
    candidateName: 'Ananya Deshmukh',
    passShortCode: '615048',
    eventName: 'Campus Placement Drive',
    action: 'APPROVED',
    documentsViewed: ['Aadhaar Card', 'Drive Call Letter', 'Passport Photo'],
    merkleRootShort: 'a3f9…e71c',
  },
];

let seedPromise: Promise<MockStoreState> | null = null;

async function buildSamplePass(vault: VaultDocument[], event: EventItem): Promise<PassArtifact> {
  const passKey = await generatePassKey();
  const pin = '2468';
  const docCiphertexts: PassDocumentPayload[] = [];
  const leafHashes: string[] = [];

  for (const doc of vault) {
    const payload = JSON.stringify({
      title: doc.title,
      type: doc.type,
      holderName: doc.metadata.holderName,
      idNumber: doc.metadata.idNumber,
      issuer: doc.metadata.issuer,
      issueDate: doc.metadata.issueDate,
      previewSummary: doc.metadata.previewSummary,
    });
    const digest = await hash(payload);
    const enc = await encrypt(payload, passKey);
    leafHashes.push(digest);
    docCiphertexts.push({
      docId: doc.id,
      type: doc.type,
      title: doc.title,
      trustLevel: doc.trustLevel,
      sha256: digest,
      iv: enc.iv,
      ciphertext: enc.ciphertext,
      proof: [],
      metadata: doc.metadata,
    });
  }

  const tree = await buildMerkle(leafHashes);
  const proofs: Record<string, PassDocumentPayload['proof']> = {};
  docCiphertexts.forEach((item, index) => {
    const proof = tree.getProof(index);
    item.proof = proof;
    proofs[item.docId] = proof;
  });

  const { wrappedPassKey, salt } = await wrapKey(passKey, pin);
  const createdAt = new Date().toISOString();
  const ttlMinutes = 360;
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
  const passId = 'pass-demo-842916';

  const { publicKey, signature } = await signPass({
    id: passId,
    eventId: event.id,
    merkleRoot: tree.root,
    expiresAt,
  });

  return {
    id: passId,
    shortCode: '842916',
    eventId: event.id,
    eventName: event.name,
    candidateId: 'usr-student-1',
    candidateName: 'Aarav Sharma',
    merkleRoot: tree.root,
    leaves: tree.leaves,
    proofs,
    docCiphertexts,
    wrappedPassKey,
    salt,
    publicKey,
    signature,
    ttlMinutes,
    createdAt,
    expiresAt,
    revokedAt: null,
    status: 'active',
    demoPinHint: pin,
  };
}

export async function loadMockStore(): Promise<MockStoreState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockStoreState;
      if (parsed && Array.isArray(parsed.events) && Array.isArray(parsed.vault)) {
        return parsed;
      }
    }
  } catch {
    // Fall through to fresh seed.
  }

  if (!seedPromise) {
    seedPromise = (async () => {
      const samplePass = await buildSamplePass(INITIAL_VAULT, INITIAL_EVENTS[0]);
      const fresh: MockStoreState = {
        users: {
          candidate: {
            id: 'usr-student-1',
            name: 'Aarav Sharma',
            phone: '+91 98765 43210',
            email: 'aarav.sharma@nit.edu.in',
            role: 'candidate',
            institution: 'NIT Bengaluru',
          },
          verifier: {
            id: 'usr-verifier-1',
            name: 'Meera Krishnan',
            phone: '+91 99001 12233',
            email: 'placement.desk@nit.edu.in',
            role: 'verifier',
            institution: 'NIT Placement Cell',
          },
        },
        events: INITIAL_EVENTS,
        vault: INITIAL_VAULT,
        passes: [samplePass],
        checkins: INITIAL_CHECKINS,
        audit: INITIAL_AUDIT,
      };
      saveMockStore(fresh);
      return fresh;
    })();
  }

  return seedPromise;
}

export function saveMockStore(state: MockStoreState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted sandboxes.
  }
}

export function broadcastMockEvent(type: 'checkin:new' | 'pass:revoked' | 'pass:created', payload: unknown): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.postMessage({ type, payload });
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments.
  }
  window.dispatchEvent(new CustomEvent('trustpass:live', { detail: { type, payload } }));
}

/** Compute live readiness and mismatch checks for any event against the student's encrypted vault. */
export function computeReadiness(event: EventItem, vault: VaultDocument[]): EventReadiness {
  const items: ReadinessItem[] = event.requiredDocs.map((req) => {
    const doc = vault.find((d) => d.type === req.type);
    if (!doc) {
      return {
        type: req.type,
        label: req.label,
        mandatory: req.mandatory,
        status: 'missing',
        note: req.mandatory ? 'Required before pass check-in' : 'Optional supporting proof',
      };
    }

    if (doc.type === 'class_12' && doc.metadata.holderName.includes('K.')) {
      return {
        type: req.type,
        label: req.label,
        mandatory: req.mandatory,
        status: 'problem',
        docId: doc.id,
        note: 'Middle initial "K." differs from Aadhaar ("Aarav Sharma")',
      };
    }

    if (doc.trustLevel === 'self_declared') {
      return {
        type: req.type,
        label: req.label,
        mandatory: req.mandatory,
        status: 'self_declared',
        docId: doc.id,
        note: 'Self-declared file · signed in Merkle tree',
      };
    }

    return {
      type: req.type,
      label: req.label,
      mandatory: req.mandatory,
      status: 'ready',
      docId: doc.id,
      note: `${doc.metadata.issuer} · ${shortHash(doc.sha256)}`,
    };
  });

  const mismatches: MismatchAlert[] = [];
  const aadhaar = vault.find((d) => d.type === 'aadhaar');
  const class12 = vault.find((d) => d.type === 'class_12');
  if (aadhaar && class12 && aadhaar.metadata.holderName !== class12.metadata.holderName) {
    mismatches.push({
      id: 'mis-name-01',
      field: 'Full Name',
      severity: 'warning',
      docs: ['Aadhaar Card', 'Class 12 Marksheet'],
      detail: `"${aadhaar.metadata.holderName}" vs "${class12.metadata.holderName}". Carry an affidavit or re-verify middle initial before desk review.`,
    });
  }

  const readyCount = items.filter((i) => i.status === 'ready' || i.status === 'self_declared').length;
  const totalCount = items.length || 1;
  const scorePercent = Math.round((readyCount / totalCount) * 100);

  return {
    eventId: event.id,
    eventName: event.name,
    eventDate: event.date,
    scorePercent,
    readyCount,
    totalCount,
    items,
    mismatches,
  };
}
