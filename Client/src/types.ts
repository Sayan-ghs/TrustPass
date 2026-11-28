export type UserRole = 'candidate' | 'verifier' | 'admin';
export type LandingRole = 'student' | 'organizer';

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  institution?: string;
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
