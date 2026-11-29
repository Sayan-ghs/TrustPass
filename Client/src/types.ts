export type UserRole = 'candidate' | 'verifier' | 'admin';
export type LandingRole = 'student' | 'organizer';

export type VerificationStatus = 'unverified' | 'partial' | 'verified';

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  institution?: string;
  verificationStatus?: VerificationStatus;
  onboardingSeen?: boolean;
  verifiedAt?: string | null;
}

export interface VerificationStatusInfo {
  status: VerificationStatus;
  haveTypes: string[];
  missingTypes: string[];
  satisfiedCount: number;
  requiredCount: number;
  completedAt: string | null;
}

export type DocTrustLevel = 'issuer_verified' | 'self_declared';

export type DocCardColor =
  | 'slate'
  | 'rust'
  | 'sage'
  | 'violet'
  | 'mustard'
  | 'teal'
  | 'rose'
  | 'graphite';

export interface VaultDocument {
  id: string;
  type: string;
  title: string;
  trustLevel: DocTrustLevel;
  source?: 'upload' | 'digilocker';
  sizeBytes: number;
  uploadedAt: string;
  sha256: string;
  iv: string;
  ciphertext: string;
  merkleRoot?: string;
  leaves?: string[];
  color?: DocCardColor;
  metadata: {
    holderName: string;
    idNumber: string;
    issuer: string;
    issueDate: string;
    fileName: string;
    mimeType: string;
    dimensions?: string;
    previewSummary?: string;
    rawPreviewDataUrl?: string;
  };
}

export interface EventRequirement {
  type: string;
  label: string;
  mandatory: boolean;
  issuerPreferred?: boolean;
}

export interface EventItem {
  id: string;
  roomId?: string;
  name: string;
  date: string;
  venue: string;
  organizerName: string;
  requiredDocs: EventRequirement[];
  createdAt: string;
}

export type ReadinessStatus = 'ready' | 'self_declared' | 'missing' | 'problem';

export interface ReadinessItem {
  type: string;
  label: string;
  mandatory: boolean;
  status: ReadinessStatus;
  source?: 'digilocker-verified' | 'self-declared' | null;
  docId?: string;
  note?: string;
}

export interface MismatchAlert {
  id: string;
  field: string;
  severity: 'warning' | 'error';
  docs: string[];
  detail: string;
}

export interface EventReadiness {
  eventId: string;
  eventName: string;
  eventDate: string;
  scorePercent: number;
  readyCount: number;
  totalCount: number;
  items: ReadinessItem[];
  mismatches: MismatchAlert[];
}

export interface MerkleProofNode {
  position: 'left' | 'right';
  hash: string;
}

export interface PassDocumentPayload {
  docId: string;
  type: string;
  title: string;
  trustLevel: DocTrustLevel;
  sha256: string;
  iv: string;
  ciphertext: string;
  proof: MerkleProofNode[];
  metadata: VaultDocument['metadata'];
}

export interface PassArtifact {
  id: string;
  shortCode: string;
  eventId: string;
  eventName: string;
  candidateId: string;
  candidateName: string;
  candidateVerificationStatus?: VerificationStatus;
  merkleRoot: string;
  leaves: string[];
  proofs: Record<string, MerkleProofNode[]>;
  docCiphertexts: PassDocumentPayload[];
  wrappedPassKey: string;
  salt: string;
  publicKey: string;
  signature: string;
  ttlMinutes: number;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string | null;
  status: 'active' | 'revoked' | 'expired';
  demoPinHint?: string;
}

export interface VerificationCheck {
  id:
    | 'signature'
    | 'event'
    | 'validity'
    | 'merkle'
    | 'issuer'
    | 'completeness';
  label: string;
  detail: string;
  status: 'pass' | 'warn' | 'fail';
}

export interface VerificationResult {
  pass: PassArtifact;
  event: EventItem;
  checks: VerificationCheck[];
  allClear: boolean;
  tamperedDocId?: string | null;
  accessRequests?: Record<
    string,
    { id: string; status: 'pending' | 'granted' | 'denied'; requestedAt: string; respondedAt?: string | null }
  >;
}

export interface StudentAccessRequest {
  id: string;
  passId: string;
  eventId: string;
  eventName: string;
  documentType: string;
  organizerName: string;
  status: 'pending' | 'granted' | 'denied';
  requestedAt: string;
}

export interface AppNotification {
  id: string;
  type: 'event_approved' | 'access_requested';
  eventId?: string;
  eventName: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface EventHistoryItem {
  id: string;
  eventId: string;
  eventName: string;
  eventDate: string;
  roomId?: string;
  status: string;
  joinedAt: string;
}

export type DecisionStatus = 'approved' | 'flagged' | 'rejected';

export interface CheckInEntry {
  id: string;
  passId: string;
  shortCode: string;
  eventId: string;
  eventName: string;
  candidateName: string;
  decision: DecisionStatus;
  flags: string[];
  note: string;
  verifiedBy: string;
  timestamp: string;
  docsCount: number;
  revoked?: boolean;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  verifierName: string;
  verifierRole: string;
  candidateName: string;
  passShortCode: string;
  eventName: string;
  action: 'VERIFIED' | 'DECRYPTED' | 'APPROVED' | 'FLAGGED' | 'REJECTED' | 'REVOKED';
  documentsViewed: string[];
  merkleRootShort: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ParsedCallLetterDoc {
  type: string;
  mandatory: boolean;
  copies: number | null;
  notes: string;
  evidence: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface ParsedCallLetterResult {
  source: 'claude' | 'ocr_rules' | 'fallback';
  fallback: boolean;
  event: {
    name: string | null;
    organizer: string | null;
    date: string | null;
    venue: string | null;
    reportingTime: string | null;
  };
  requiredDocs: ParsedCallLetterDoc[];
  warnings: string[];
}

export interface DigilockerIssuedDoc {
  docId: string;
  type: string;
  title: string;
  issuer: string;
  issuerId: string;
  issuedOn: string | null;
  holderName?: string;
  dob?: string;
}

export interface DigilockerImportItem {
  docId: string;
  type: string;
  title: string;
  fileBase64: string;
  mimeType: string;
  metadata: {
    name?: string;
    dob?: string;
    issuedOn?: string;
    expiresOn?: string;
  };
  issuerId: string;
  importToken: string;
}
