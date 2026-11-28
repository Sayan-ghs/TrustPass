# TrustPass API Contract

All endpoints return the standard envelope:
```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```
On error, `success` is `false`, `data` is `null`, and `error` is a human-readable message.

---

## Authentication (`/api/auth`)

### `POST /api/auth/student/register`
- **Body:** `{ "name": "string", "email": "string", "password": "string (min 8)", "phone": "string (optional)" }`
- **Response (201):** `{ "token": "jwt", "user": { "id", "name", "email", "phone", "role": "candidate", "publicKey" } }`
- **Errors:** `409` duplicate email, `400` validation error.

### `POST /api/auth/student/login`
- **Body:** `{ "email": "string", "password": "string" }`
- **Response (200):** `{ "token": "jwt", "user": { "id", "name", "email", "phone", "role": "candidate", "publicKey" } }`
- **Errors:** `401` invalid email/password or non-candidate account.

### `POST /api/auth/organizer/register`
- **Body:** `{ "name": "string", "email": "string", "password": "string (min 8)", "inviteCode": "string", "phone": "string (optional)" }`
- **Response (201):** `{ "token": "jwt", "user": { "id", "name", "email", "phone", "role": "verifier", "publicKey" } }`
- **Errors:** `403` invalid `inviteCode`, `409` duplicate email.

### `POST /api/auth/organizer/login`
- **Body:** `{ "email": "string", "password": "string" }`
- **Response (200):** `{ "token": "jwt", "user": { "id", "name", "email", "phone", "role": "verifier" | "admin", "publicKey" } }`
- **Errors:** `401` invalid email/password or candidate account.

### `GET /api/auth/me`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200):** `{ "user": { "id", "name", "email", "phone", "role", "publicKey" } }`

---

## Vault (`/api/vault`) — `candidate` only
- `GET /api/vault` → `{ docs, merkleRoot }`
- `POST /api/vault/docs` → `{ document: { id, type, sha256, trust }, merkleRoot }`
- `GET /api/vault/docs/:id` → `{ document }`
- `DELETE /api/vault/docs/:id` (body `{ merkleRoot, leaves }`) → `{ deletedId, merkleRoot }`

---

## Events (`/api/events`) — authenticated
- `GET /api/events` → `{ events }`
- `POST /api/events` (`admin`, `verifier`) — body `{ name, date (YYYY-MM-DD or ISO), requiredDocs: [{ type, mandatory, notes }], verifierIds? }` → `{ event }` (201)
- `POST /api/events/parse` (`candidate`, `verifier`, `admin`, 10/min rate limit) — `multipart/form-data` (`file`: JPEG/PNG/WebP/PDF, max 8 MB) →
  `{ source: "gemini"|"ocr_rules"|"fallback", fallback: boolean, event: { name, organizer, date, venue, reportingTime }, requiredDocs: [{ type, mandatory, copies, notes, evidence, confidence }], warnings: string[] }`
- `GET /api/events/document-types` → `{ documentTypes: [{ slug, label }] }`
- `GET /api/events/:id/readiness` (`candidate`) → `{ readiness, readinessPercentage, problems }`
- `GET /api/events/:id/checkins` (`admin`, `verifier`) → `{ checkins }`
- `GET /api/events/:id` → `{ event }`

---

## Passes (`/api/passes`) — `candidate` only
- `POST /api/passes` → `{ passId, shortCode }` (201)
- `GET /api/passes/mine` → `{ passes: [{ id, shortCode, event, merkleRoot, expiresAt, revoked, status, createdAt }] }`
- `POST /api/passes/:id/revoke` → `{ passId, revoked: true }`

---

## Verification & Audit (`/api/verify`, `/api/audit`) — `verifier`, `admin`
- `GET /api/verify/:passIdOrShortCode` — accepts 24-hex ObjectId or 6-digit `shortCode` → `{ passId, shortCode, userId, eventId, merkleRoot, proofs, docCiphertexts, wrappedPassKey, salt, publicKey, signature, expiresAt, documents, event }`
- `POST /api/verify/:passIdOrShortCode/decision` — body `{ decision: "approved"|"flagged"|"rejected", flags: string[], note: string }` → `{ checkin }` (201)
- `GET /api/audit` → `{ entries }`

---

## DigiLocker (`/api/digilocker`) — `candidate` only (except `/callback`)
- `GET /api/digilocker/config` → `{ mode: "mock" | "real" }`
- `POST /api/digilocker/connect` → `{ url }` (creates 10-minute `DigilockerSession` with PKCE)
- `GET /api/digilocker/callback` — OAuth callback (`state`, `code` / `error`) → redirects to `CLIENT_ORIGIN/student?digilocker=connected|denied|error`
- `GET /api/digilocker/documents` → `{ documents }`
- `POST /api/digilocker/import` — body `{ docIds: string[] }` (max 10) → `{ items: [{ docId, type, title, fileBase64, mimeType, metadata, issuerId, importToken }] }`
- `POST /api/digilocker/disconnect` → `{ disconnected: true }`

*Vault integration:* `POST /api/vault/docs` accepts optional `importToken`. When valid and matching `sha256` and `type`, stores `trust: "issuer-verified"` and `source: "digilocker"`; if invalid/tampered, returns `400`.
