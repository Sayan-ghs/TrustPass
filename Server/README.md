# TrustPass API

TrustPass is a Node.js/Express backend for encrypted document-vault coordination, event readiness, short-lived passes, verifier check-ins, and demo issuer signatures. The browser remains responsible for document encryption, hashing, Merkle-tree construction, and client-side signature verification. The API stores opaque ciphertext and client-supplied cryptographic values; it never decrypts documents or receives a PIN/private key.

## Requirements

- Node.js 20 or later
- MongoDB (MongoDB Atlas or a local MongoDB instance)
- npm
- Optional: an Anthropic API key for call-letter parsing; parsing falls back to a sample checklist when the key is missing or parsing fails

## Setup

Run these commands from the project root (`C:\TrustPass` on Windows):

```powershell
npm install
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edit the **root `.env` file** (not `src/config/env.js` and not a file inside `src/config`). Set `MONGODB_URI` to your Atlas connection string or, if MongoDB is running locally, `mongodb://127.0.0.1:27017/trustpass`. Put the generated random value in `JWT_SECRET`. Replace the Atlas username/password/cluster placeholders if using Atlas. URL-encode special characters in Atlas credentials.

Seed demo users, documents, vaults, and an event:

```powershell
npm run seed
```

Start the API in a second terminal:

```powershell
npm run dev
```

For production, start with `npm start`. The API listens on `PORT` (default `8000`); `GET /health` checks that the process is responding. Database connection is required before the server starts.

The seed script prints the verifier, candidate, and event IDs. OTP is mocked: use the configured `MOCK_OTP` (default `123456`) to sign in. The seeded verifier can sign in with the matching `verifier` role or without a `role` field; a public OTP request cannot grant verifier/admin privileges. The seeded ciphertext and hashes are non-sensitive demo values, not real encrypted documents or a valid client-built Merkle tree. Use client-generated cryptographic values in a real client.

## Environment variables

| Variable | Required | Default | Description |
|---|---:|---|---|
| `PORT` | No | `8000` | HTTP port |
| `MONGODB_URI` | Yes | — | MongoDB connection URI |
| `JWT_SECRET` | Yes | — | JWT signing secret; at least 32 characters |
| `JWT_EXPIRES_IN` | No | `7d` | JWT lifetime |
| `CLIENT_ORIGIN` | No | `http://localhost:3000` | Allowed CORS origin; multiple origins may be comma-separated |
| `ANTHROPIC_API_KEY` | No | Empty | Enables Claude call-letter parsing |
| `CLAUDE_MODEL` | No | `claude-sonnet-5-5` | Anthropic model name |
| `ISSUER_PRIVATE_KEY_PEM` | No | Empty | Issuer ECDSA P-256 private key PEM |
| `ISSUER_PUBLIC_KEY_PEM` | No | Empty | Matching issuer public key PEM |
| `MOCK_OTP` | No | `123456` | OTP accepted by the demo auth endpoint |
| `DEMO_MODE` | No | `false` | Allows demo issuer signing in production only when set to `true` |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |

If both issuer PEM variables are empty, the process generates an in-memory ECDSA P-256 key pair and logs a warning. The generated pair changes on restart; configure both matching PEM values if signatures must remain verifiable across restarts. If only one key is set or the pair does not match, startup fails.

## API conventions

- Base URL: `http://localhost:8000`
- JSON responses use `{ "success": true, "data": ..., "error": null }` or `{ "success": false, "data": null, "error": "..." }`.
- Authenticated requests use `Authorization: Bearer <token>`.
- Request JSON is limited to 10 MB. Call-letter uploads are limited to one PDF/image file up to 8 MB.
- Candidate-only routes require a candidate account. Event creation is admin/verifier-only. Verification and event check-ins are verifier/admin-only; verifier access is limited to events they created or are assigned to.
- Status codes include `400` invalid input, `401` missing/invalid auth, `403` insufficient access, `404` missing resource, `409` conflict, `410` revoked/expired pass, and `413` oversized upload/body.
- Pass expiry is set from `ttlMinutes` (default 360, maximum 720). MongoDB removes the pass 24 hours after its `expiresAt`.
- The server checks vault-root equality when creating a pass, but deliberately does not recompute the Merkle tree or verify the client signature. Those checks belong in the client/verifier cryptographic flow.

## Endpoint reference

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | Health check |
| `POST` | `/api/auth/otp` | Public | Request mock OTP |
| `POST` | `/api/auth/verify` | Public | Verify OTP and get JWT |
| `POST` | `/api/vault/docs` | Candidate | Store encrypted document and client vault state |
| `GET` | `/api/vault` | Candidate | List document metadata/trust and vault root (no ciphertext) |
| `GET` | `/api/vault/docs/:id` | Candidate owner | Fetch one document including ciphertext |
| `DELETE` | `/api/vault/docs/:id` | Candidate owner | Delete a document and set updated client vault state |
| `POST` | `/api/events` | Admin/verifier | Create an event |
| `GET` | `/api/events` | Authenticated | List active events |
| `POST` | `/api/events/parse` | Candidate/admin | Parse an uploaded call letter; returns fallback checklist on any parsing failure |
| `GET` | `/api/events/:id` | Authenticated | Event details |
| `GET` | `/api/events/:id/readiness` | Candidate | Compare vault documents with event requirements |
| `GET` | `/api/events/:id/checkins` | Assigned verifier/admin | List check-ins and candidate names |
| `POST` | `/api/passes` | Candidate | Create a pass for an active event |
| `GET` | `/api/passes/mine` | Candidate | List the signed-in candidate's passes |
| `POST` | `/api/passes/:id/revoke` | Pass owner | Revoke a pass and emit a live socket event |
| `GET` | `/api/verify/:passId` | Assigned verifier/admin | Fetch pass verification data |
| `POST` | `/api/verify/:passId/decision` | Assigned verifier/admin | Record a decision/check-in |
| `GET` | `/api/issuer/public-key` | Public | Get the demo issuer public key PEM |
| `POST` | `/api/issuer/sign` | Candidate/admin, demo only | Sign a stored document hash and mark it issuer-verified |

### Request/response shapes

All responses below are inside the standard `{ success, data, error }` envelope.

**Authentication**

`POST /api/auth/otp`

```json
{ "phone": "9000000002" }
```

```json
{ "success": true, "data": { "sent": true }, "error": null }
```

`POST /api/auth/verify` (omit `role` when logging in as the seeded verifier):

```json
{ "phone": "9000000002", "otp": "123456" }
```

```json
{
  "success": true,
  "data": {
    "token": "<jwt>",
    "user": { "id": "<user-id>", "phone": "9000000002", "name": "Rahul Kumar Sen", "role": "candidate" }
  }
}
```

Public signup can create candidate accounts only; it cannot assign verifier/admin roles.

**Vault**

`POST /api/vault/docs` — send client-encrypted base64 fields and the updated client-computed vault state:

```json
{
  "type": "aadhaar",
  "ciphertext": "Y2lwaGVydGV4dA==",
  "iv": "MDEyMzQ1Njc4OWFiY2RlZg==",
  "sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "metadata": {
    "name": "Rahul Kumar Sen",
    "dob": "2002-04-15",
    "fileSizeKB": 120,
    "issuedOn": "2024-01-01",
    "expiresOn": "2030-01-01"
  },
  "merkleRoot": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "leaves": ["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"]
}
```

The hash/root values above are format-valid examples for API smoke testing only. Real clients must compute them in the browser. Response: `{ "success": true, "data": { "document": { "id": "<document-id>", "type": "aadhaar", "sha256": "...", "trust": "self-declared" }, "merkleRoot": "..." }, "error": null }`.

`GET /api/vault` returns `data.docs` without ciphertext plus `data.merkleRoot`. `GET /api/vault/docs/:id` returns the owned document with ciphertext and IV. `DELETE /api/vault/docs/:id` requires a JSON body containing the updated `merkleRoot` and `leaves`.

**Events and readiness**

`POST /api/events`:

```json
{
  "name": "Campus Placement Drive",
  "date": "2027-01-15T09:00:00.000Z",
  "requiredDocs": [
    { "type": "aadhaar", "mandatory": true, "notes": "Government photo ID" },
    { "type": "pan", "mandatory": true, "notes": "PAN card" }
  ],
  "verifierIds": []
}
```

`POST /api/events/parse` uses `multipart/form-data` with a single file field named `file`. Supported MIME types are PDF, JPEG, PNG, GIF, and WebP. The parsed response contains `data.requiredDocs` and `data.fallback`; `fallback: true` means Claude was unavailable, timed out, or returned invalid output.

`GET /api/events/:id/readiness` returns a `readiness` array with per-document `ready`, `self-declared`, `missing`, or `problem` status, an overall `readinessPercentage`, and structured `problems` such as name/DOB mismatch, expiry, or photo size.

**Passes and verification**

`POST /api/passes`:

```json
{
  "eventId": "{{eventId}}",
  "merkleRoot": "{{merkleRoot}}",
  "proofs": [],
  "docCiphertexts": [],
  "wrappedPassKey": "client-wrapped-one-time-key",
  "salt": "client-generated-salt",
  "publicKey": "client-public-key",
  "signature": "client-signature",
  "ttlMinutes": 360
}
```

The submitted root must equal the signed-in user's current vault root or the API returns `409`. `proofs`, ciphertexts, key, and signature must be produced by the real client in a real integration; this API stores them and does not verify/decrypt them.

`GET /api/verify/:passId` returns proofs, re-encrypted document ciphertexts, wrapped key, salt, public key/signature, expiry, issuer trust/signatures, and event requirements. A revoked or expired pass returns `410`. `POST /api/verify/:passId/decision` accepts:

```json
{ "decision": "approved", "flags": [], "note": "Documents checked" }
```

Valid decisions are `approved`, `flagged`, and `rejected`. An approved pass is marked `used`.

**Issuer**

`GET /api/issuer/public-key` is available only outside production or with `DEMO_MODE=true`; it returns `{ "success": true, "data": { "publicKey": "-----BEGIN PUBLIC KEY-----..." }, "error": null }`.

`POST /api/issuer/sign` (candidate bearer token; `userId` is optional):

```json
{ "sha256": "{{sha256}}", "type": "aadhaar" }
```

The matching owned document must already exist. Response: `{ "success": true, "data": { "issuerId": "mock-university", "issuerSig": "<base64-signature>" }, "error": null }`.

## Postman walkthrough

Create a Postman environment with:

| Variable | Initial value |
|---|---|
| `baseUrl` | `http://localhost:8000` |
| `candidateToken` | (empty) |
| `verifierToken` | (empty) |
| `eventId` | (copy from seeded event or event-list response) |
| `documentId` | (copy from vault response) |
| `passId` | (set from pass-create response) |
| `merkleRoot` | (copy from `GET /api/vault`) |
| `sha256` | (copy from a document in `GET /api/vault`) |

### 1. Confirm the API and sign in

1. `GET {{baseUrl}}/health` — expect `200`.
2. `POST {{baseUrl}}/api/auth/otp`, body `raw` → `JSON`:
   ```json
   { "phone": "9000000002" }
   ```
3. `POST {{baseUrl}}/api/auth/verify`:
   ```json
   { "phone": "9000000002", "otp": "123456" }
   ```
   In the Postman **Tests** tab, save the token:
   ```javascript
   pm.environment.set("candidateToken", pm.response.json().data.token);
   ```
4. Repeat the verify request for phone `9000000001`, omitting `role`, and save its token as `verifierToken`. Add a **Bearer Token** authorization header using `{{candidateToken}}` or `{{verifierToken}}` for the relevant request.

### 2. Load seeded event and check readiness

1. `GET {{baseUrl}}/api/events` with the candidate token. Copy the event `_id` into `eventId`.
2. `GET {{baseUrl}}/api/events/{{eventId}}/readiness` with the candidate token. Priya's seeded documents deliberately contain a name mismatch; sign in as `9000000003` to see the readiness problem.
3. `GET {{baseUrl}}/api/vault` with a candidate token. Copy its `merkleRoot`, and a document's `sha256`/`id` into the environment variables.

### 3. Exercise vault storage

Send `POST {{baseUrl}}/api/vault/docs` with the candidate token and the vault JSON shown above. Use syntactically valid base64 strings and 64-character hexadecimal hashes. For a real flow, calculate the ciphertext, IV, SHA-256, Merkle root, and leaves in the browser; the server does not calculate them.

For the Postman smoke test, set `merkleRoot` from the preceding vault GET, or use the example root above. In the Tests tab of the add-document request, capture the returned IDs/hash:

```javascript
const data = pm.response.json().data;
pm.environment.set("documentId", data.document.id);
pm.environment.set("sha256", data.document.sha256);
pm.environment.set("merkleRoot", data.merkleRoot);
```

Then test:

- `GET {{baseUrl}}/api/vault` — confirm the document is listed without `ciphertext`.
- `GET {{baseUrl}}/api/vault/docs/{{documentId}}` — confirm the owned document includes `ciphertext`.
- `DELETE {{baseUrl}}/api/vault/docs/{{documentId}}` — include a JSON body with the updated `merkleRoot` and `leaves`.

### 4. Create and verify a pass

Use `POST {{baseUrl}}/api/passes` with the candidate token and the pass JSON above. The `merkleRoot` must exactly match `GET /api/vault`. Save `data.passId` in the Postman Tests tab:

```javascript
pm.environment.set("passId", pm.response.json().data.passId);
```

Then use the verifier token:

- `GET {{baseUrl}}/api/verify/{{passId}}` — fetch verification data.
- `POST {{baseUrl}}/api/verify/{{passId}}/decision` with `{ "decision": "approved", "flags": [], "note": "Documents checked" }`.
- `GET {{baseUrl}}/api/events/{{eventId}}/checkins` — see the decision.

The verifier must be assigned to that event. The seeded verifier is assigned to the seeded event.

### 5. Try remaining APIs

- `POST {{baseUrl}}/api/passes/{{passId}}/revoke` with the candidate token.
- `GET {{baseUrl}}/api/passes/mine` with the candidate token.
- `POST {{baseUrl}}/api/events` with the verifier token and the event JSON shown earlier.
- `POST {{baseUrl}}/api/events/parse` with candidate token → **Body → form-data** → key `file`, set its type to **File**, and choose a PDF/image. Without `ANTHROPIC_API_KEY`, expect the fallback checklist and `fallback: true`.
- `GET {{baseUrl}}/api/issuer/public-key` without authentication.
- `POST {{baseUrl}}/api/issuer/sign` with candidate token and `{ "sha256": "{{sha256}}", "type": "aadhaar" }`. The `sha256` must match an owned stored document.

For real-time socket testing, connect a Socket.IO client with `{ auth: { token: "<JWT>" } }`, then emit `join:pass` with `{ "passId": "<id>" }` or `join:event` with `{ "eventId": "<id>" }`. Listen for `pass:revoked`, `pass:viewed`, and `checkin:new`. Room membership is authenticated and ownership/event-assignment checked.

## Common errors

| Status | Meaning |
|---:|---|
| `400` | Invalid JSON, field validation, unsupported upload type, or missing uploaded file |
| `401` | Missing/invalid/expired JWT or invalid OTP |
| `403` | Role/ownership/event assignment denied, or issuer signing disabled |
| `404` | Document, event, or pass not found |
| `409` | Vault root mismatch, closed event, or conflicting pass state |
| `410` | Pass was revoked or expired |
| `413` | Request body or uploaded file exceeds its limit |
