# TrustPass Backend API Contract

This contract describes the current implementation in `Server/src`. It is an
audit record, not a statement of intended behavior. All API responses use JSON.

## Conventions

- Successful API responses use `{ "success": true, "data": ..., "error": null }`.
- Errors use `{ "success": false, "data": null, "error": "..." }`. Validation
  errors may combine multiple field messages into one string.
- Error statuses common to API routes: `400` invalid body/parameters or malformed
  JSON; `401` missing/invalid/expired authentication or invalid OTP; `403`
  insufficient role/access; `404` missing route/resource; `409` duplicate record,
  conflicting state, or stale vault root; `413` oversized body/upload; `429`
  rate limit; `500` unhandled server error. A route's additional errors are listed
  below.
- Protected routes accept `Authorization: Bearer <JWT>`. JWTs are signed with
  `JWT_SECRET`; `jsonwebtoken`'s default HMAC-SHA256 algorithm is used. The
  payload contains `sub` (MongoDB user ID), `role`, `iat`, and `exp`; expiration
  is configured by `JWT_EXPIRES_IN` (default `7d`). HTTP middleware verifies the
  JWT and reloads the user from MongoDB before authorization.
- Database role values are exactly `candidate`, `verifier`, and `admin`.
  Frontend role mapping must be `student` → `candidate` and
  `event organizer` / `organizer` → `verifier`. The current public OTP flow
  cannot provision a verifier or admin; these accounts must already be
  provisioned.

## Routes

### Health and authentication

| Method and full path | Auth / allowed roles | Request | Success response | Errors |
|---|---|---|---|---|
| `GET /health` | Public | None | `{ success: true, data: { status: "ok" }, error: null }` | None in handler |
| `POST /api/auth/otp` | Public | JSON `{ phone: string }`; trimmed, 1–32 characters | `200` `{ sent: true }` (inside `data`) | `400` invalid body; `429` authentication limiter |
| `POST /api/auth/verify` | Public | JSON `{ phone: string, otp: string, role?: "candidate" \| "verifier" \| "admin", name?: string, email?: string }`; phone/OTP 1–32 chars, name 1–200 chars, email valid and up to 254 chars | `200` `{ token, user: { id, phone, email, name, role, publicKey } }` (inside `data`) | `400` invalid body; `401` invalid OTP; `403` selected role does not match an existing account, or an unprovisioned privileged role is requested; `409` duplicate phone; `429` authentication limiter |

`POST /api/auth/otp` is a demo stub: it returns `{ sent: true }` and does not
send an OTP. `MOCK_OTP` is the accepted OTP in the verify flow. Optional name
and email values are saved only when this flow creates a new candidate; verifying
an existing account does not update its profile.

### Vault (candidate only)

All `/api/vault` routes require authentication and role `candidate`.

| Method and full path | Request | Success response | Errors |
|---|---|---|---|
| `POST /api/vault/docs` | JSON `{ type: string, ciphertext: base64, iv: base64, sha256: 64-char hex, metadata?: { name?: string, dob?: ISO date, fileSizeKB?: finite nonnegative number, issuedOn?: ISO date, expiresOn?: ISO date }, merkleRoot: 64-char hex, leaves: 64-char hex[] }`. `type` is a lowercase slug; `leaves` max 10,000. | `201` `{ document: { id, type, sha256, trust: "self-declared" }, merkleRoot }` | `400` invalid body; `401`/`403`; `409` duplicate/unique conflict; `500` storage failure |
| `GET /api/vault` | None | `200` `{ docs: [{ id, type, sha256, trust, issuerId?, issuerSig?, metadata, createdAt, updatedAt }], merkleRoot: string \| null }`. List excludes `ciphertext` and `iv`. | `401`/`403`; `500` |
| `GET /api/vault/docs/:id` | MongoDB document ID in path | `200` document `{ id, type, ciphertext, iv, sha256, trust, issuerId?, issuerSig?, metadata, createdAt, updatedAt }` | `400` invalid ID; `401`/`403`; `404` document not found; `500` |
| `DELETE /api/vault/docs/:id` | Path ID; JSON `{ merkleRoot: 64-char hex, leaves: 64-char hex[] }` (max 10,000 leaves) | `200` `{ deleted: true, merkleRoot }` | `400` invalid ID/body; `401`/`403`; `404` document not found; `500` vault update/restore failure |

The server stores the supplied vault root and leaves; it does not calculate the
Merkle tree or validate that the submitted root/leaves correspond to the stored
documents.

### Events

Every `/api/events` route requires authentication.

| Method and full path | Auth / allowed roles | Request | Success response | Errors |
|---|---|---|---|---|
| `POST /api/events` | `admin`, `verifier` | JSON `{ name: string, date: ISO datetime or YYYY-MM-DD, requiredDocs: [{ type: lowercase_slug, mandatory?: boolean, notes?: string }], verifierIds?: MongoId[] }`; name 1–200 chars; 1–100 required docs; max 100 verifier IDs. `mandatory` defaults `true`, `notes` defaults `""`, `verifierIds` defaults `[]`. | `201` `{ event }` | `400` invalid body; `401`/`403`; `409` duplicate constraint; `500` |
| `GET /api/events` | Any authenticated role | None | `200` `{ events: active events[] }` sorted by date ascending; fields selected are name, orgId, date, requiredDocs, verifierIds, status. | `401`; `500` |
| `POST /api/events/parse` | `candidate`, `admin` | `multipart/form-data`, one field named `file`; accepted MIME types: PDF, JPEG, PNG, GIF, WebP; maximum 8 MiB. No additional multipart fields are used. | `200` `{ requiredDocs: [{ type, mandatory, notes }], fallback: boolean }`; `fallback` is `true` when parsing is unavailable or fails. | `400` missing file, unsupported type, invalid parse request; `401`/`403`; `413` file over 8 MiB; `429`; parsing failure itself returns the fallback checklist rather than an error |
| `GET /api/events/:id` | Any authenticated role | MongoDB event ID in path | `200` `{ event }` | `400` invalid ID; `401`; `404` event not found; `500` |
| `GET /api/events/:id/readiness` | `candidate` | MongoDB event ID in path | `200` `{ readiness: [{ type, mandatory, notes, status }], readinessPercentage, problems }`; status is `missing`, `problem`, `ready`, or `self-declared`. | `400` invalid ID; `401`/`403`; `404` event not found; `500` |
| `GET /api/events/:id/checkins` | `admin`, `verifier`; additionally must be event owner, assigned verifier, or admin | MongoDB event ID in path | `200` `{ checkins: [{ id, candidateName, decision, flags, note, createdAt }] }` | `400` invalid ID; `401`/`403`; `404` event not found; `500` |

Readiness problem objects include `name_mismatch` / `dob_mismatch` with
`docTypes`, `expired_document` with `docType`, and `photo_size_out_of_range`
with `docType`.

### Passes (candidate only)

All `/api/passes` routes require authentication and role `candidate`.

| Method and full path | Request | Success response | Errors |
|---|---|---|---|
| `POST /api/passes` | JSON `{ eventId: MongoId, merkleRoot: 64-char hex, proofs: [{ docType, sha256: 64-char hex, proof: [{ position: "left" \| "right", hash: 64-char hex }] }], docCiphertexts: [{ docType, ciphertext: base64, iv: base64 }], wrappedPassKey: string, salt: string, publicKey: string, signature: string, ttlMinutes?: integer }`. Proofs/ciphertexts max 100; proof nodes max 256; TTL 1–720 minutes, default 360. | `201` `{ passId }` | `400` invalid body; `401`/`403`; `404` event not found; `409` supplied root differs from user's current vault root or event is closed; `409` duplicate constraint; `500` |
| `GET /api/passes/mine` | None | `200` `{ passes: [{ id, event, merkleRoot, expiresAt, revoked, status, createdAt }] }` | `401`/`403`; `500` |
| `POST /api/passes/:id/revoke` | MongoDB pass ID in path | `200` `{ passId, revoked: true }`; emits `pass:revoked` to the pass room | `400` invalid ID; `401`/`403`; `404` pass not found or not owned; `500` |

### Verification (verifier or admin)

All `/api/verify` routes require authentication and role `verifier` or `admin`.
The verifier must also own the event, be assigned to it, or be an admin.

| Method and full path | Request | Success response | Errors |
|---|---|---|---|
| `GET /api/verify/:passId` | MongoDB pass ID in path | `200` `{ passId, userId, eventId, merkleRoot, proofs, docCiphertexts, wrappedPassKey, salt, publicKey, signature, expiresAt, documents: [{ docType, sha256, trust, issuerSig, issuerId }], event: { name, requiredDocs } }`; records a `pass_viewed` audit log and emits `pass:viewed`. | `400` invalid ID; `401`/`403`; `404` pass/event not found; `410` revoked or expired; `500` |
| `POST /api/verify/:passId/decision` | JSON `{ decision: "approved" \| "flagged" \| "rejected", flags?: string[], note?: string }`; max 50 flags (each 1–200 chars), note max 2,000 chars; defaults `[]` and `""`. | `201` `{ checkin: { id, passId, eventId, verifierId, decision, flags, note, createdAt } }`; creates a CheckIn, emits `checkin:new`; approving marks the pass used. | `400` invalid ID/body; `401`/`403`; `404` pass/event not found; `409` already-used or no longer available for approval; `410` revoked or expired; `500` |

### Issuer

| Method and full path | Auth / allowed roles | Request | Success response | Errors |
|---|---|---|---|---|
| `GET /api/issuer/public-key` | Only in non-production or when `DEMO_MODE=true` | None | `200` `{ publicKey: PEM string }` | `403` demo issuer disabled in production; `500` |
| `POST /api/issuer/sign` | Only in non-production or when `DEMO_MODE=true`; then requires `candidate` or `admin` auth | JSON `{ userId?: MongoId, sha256: 64-char hex, type: lowercase_slug }`; strict object | `200` `{ issuerId: "mock-university", issuerSig: base64 signature }` | `400` invalid body; `401`/`403`; `404` matching owned document not found; `500` |

For `POST /api/issuer/sign`, a candidate may sign only their own document. An
admin may supply another user's `userId`.

## Socket.IO

- Socket.IO uses the same parsed `CLIENT_ORIGIN` allowlist as HTTP CORS.
- Authentication is supplied as `io(url, { auth: { token } })`; the token is
  verified using `JWT_SECRET`, and the user is reloaded from MongoDB.
- Client-to-server room requests:
  - `join:event` with `{ eventId }`, followed optionally by an acknowledgement
    `{ success: true }` or `{ success: false, error }`. Only verifier/admin users
    who can access that event may join.
  - `join:pass` with `{ passId }`, followed optionally by the same acknowledgement
    shape. Only the pass owner or an authorized event verifier/admin may join.
- Server-to-client events:
  - `pass:revoked` to `pass:<passId>` with `{ passId, eventId, revokedAt }`.
  - `pass:viewed` to `pass:<passId>` with `{ passId, verifierId, viewedAt }`.
  - `checkin:new` to `event:<eventId>` with `{ id, passId, eventId, verifierId, decision, flags, note, createdAt }`.

## CORS, payload limits, and rate limits

- `CLIENT_ORIGIN` defaults to `http://localhost:3000` (the Vite development origin). Its comma-separated values
  are trimmed and used as the exact origin allowlist for both Express CORS and
  Socket.IO. No wildcard origin is configured. Both explicitly allow the
  `Authorization` and `Content-Type` headers.
- JSON and URL-encoded body limits are both `10mb`.
- General API limiter: 100 requests per IP per 15 minutes.
- `/api/auth/*` limiter: 10 requests per IP per 15 minutes, in addition to the
  general limiter.
- Call-letter upload limit: one file, 8 MiB maximum.

## Environment variables

All variables below are read by `Server/src/config/env.js` (dotenv is loaded
there). Defaults and constraints:

| Variable | Default / constraint | Purpose |
|---|---|---|
| `NODE_ENV` | `development`; only `development`, `test`, `production` | Runtime mode |
| `PORT` | `8000`; integer 1–65535 | HTTP port |
| `MONGODB_URI` | Required non-empty string; error text suggests `mongodb://localhost:27017/TrustPass` | MongoDB connection |
| `JWT_SECRET` | Minimum 32 characters; error text includes a suggested development value | JWT signing and verification |
| `JWT_EXPIRES_IN` | `7d` | Token expiry |
| `CLIENT_ORIGIN` | `http://localhost:3000` | HTTP and Socket.IO CORS origin(s), comma-separated |
| `ANTHROPIC_API_KEY` | Empty string | Optional call-letter parsing provider credential |
| `CLAUDE_MODEL` | `claude-sonnet-5-5` | Call-letter parsing model |
| `ISSUER_PRIVATE_KEY_PEM` | Empty string | Optional issuer ECDSA P-256 private key |
| `ISSUER_PUBLIC_KEY_PEM` | Empty string | Optional issuer ECDSA P-256 public key |
| `MOCK_OTP` | `123456`; non-empty string | Demo OTP checked by verification |
| `DEMO_MODE` | `false`; only `true` or `false` | Enables issuer signing in production when true |

The issuer keys must either both be blank (an in-memory demo pair is generated)
or both be supplied as a matching ECDSA P-256 pair.

## Expected-behavior audit

| # | Result | Evidence and finding |
|---|---|---|
| 1 | **PASS after Phase C fix** | `Server/src/utils/apiResponse.js` now includes `success`, `data`, and `error` for both outcomes. Validation failures and the health endpoint use the same three keys. |
| 2 | **PASS after Phase C fix** | Both endpoints exist at `Server/src/routes/auth.js:8-9`. `verifyOtpSchema` accepts optional `role`; an existing account can now authenticate with its matching selected role, while new public OTP signups remain candidate-only. `MOCK_OTP` remains configurable and defaults to `123456`. |
| 3 | **PASS** | User role enum is `candidate`, `verifier`, `admin` at `Server/src/models/User.js:10-15`. Map UI `student` to `candidate`; map UI `event organizer` / `organizer` to `verifier`. |
| 4 | **PASS, with server-side integrity limitation** | `POST /docs` accepts ciphertext, IV, SHA-256, metadata, Merkle root and leaves at `Server/src/controllers/vaultController.js:27-34`; the vault list selects no ciphertext at `:72-95` and includes the root; detail returns ciphertext at `:100-130`; delete accepts updated root/leaves at `:36-37, 134-162`. The server trusts the caller-supplied root/leaves and does not recompute them. |
| 5 | **PASS** | Event routes are in `Server/src/routes/events.js:20-47`; parse uploads `file` with an 8 MiB limit in `Server/src/middleware/uploadCallLetter.js:13,24`, and parser returns a fallback checklist with `fallback: true` when unavailable/failing in `Server/src/services/claude.js:40-45, 59-103`. Readiness and check-ins are implemented in `Server/src/controllers/eventsController.js:78-185`. |
| 6 | **PASS** | Pass creation compares the submitted root against the user's current vault root and returns `409` on mismatch at `Server/src/controllers/passesController.js:59-66`; revoke emits `pass:revoked` at `:113-120`; `/mine` is routed at `Server/src/routes/passes.js:16-18`. |
| 7 | **PASS** | Revoked/expired passes return `410` in `Server/src/controllers/verifyController.js:20-39, 43-48`; successful view logs and emits at `:74-86`; decision creates CheckIn and emits `checkin:new` at `:132-176`. |
| 8 | **PASS after Phase C fix** | Both issuer routes are now gated by `demoIssuerOnly` in `Server/src/routes/issuer.js`; the guard allows non-production or `DEMO_MODE=true` (`Server/src/controllers/issuerController.js:19-23`). |
| 9 | **PASS** | Socket JWT authentication reads `handshake.auth.token` at `Server/src/services/socket.js:21-50`; room handlers are `join:event` and `join:pass` at `:53-114`; server emissions of `pass:revoked`, `pass:viewed`, and `checkin:new` are in `Server/src/controllers/passesController.js:113-120` and `Server/src/controllers/verifyController.js:82-86, 169-175`. |
| 10 | **PASS after Phase C fix** | `CLIENT_ORIGIN` now defaults to the Vite origin `http://localhost:3000`, with the same explicit allowlist and `Authorization`/`Content-Type` headers passed to HTTP and Socket.IO (`Server/src/config/env.js`, `Server/src/index.js`). JSON limit remains 10mb. Auth permits 10 requests/IP/15 min, with the general limiter at 100/IP/15 min; repeated auth retries can exhaust the auth limit. |

### Mismatches and implementation limitations recorded

1. Vault root/leaves are client-submitted and stored without server recomputation
   or consistency checks; clients must calculate and maintain them correctly.
2. Authentication is limited to 10 requests per IP per 15 minutes. This supports
   basic local flows but may block rapid manual retries.
