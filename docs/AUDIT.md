# TrustPass Full-Stack Audit

## 1. Root Causes of Reported Symptoms

| Symptom | Root Cause | Evidence (File & Line) | Fix Applied |
|---|---|---|---|
| **1. Event Organization section does not work at all** | `quickDemoLogin('organizer')` generated a fake `tp_demo_jwt_...` token rejected by `requireAuth` (`jwt.verify` 401), `GET /api/audit` returned 404, `GET /api/events/default/checkins` sent literal `"default"` instead of an ObjectId, and `Scan.tsx` called candidate-only `GET /api/passes/mine` (403). | `Client/src/context/AuthContext.tsx:82-98`, `Client/src/lib/legacyApi.ts:707-725`, `Client/src/organizer/Scan.tsx:80-85`, `Server/src/index.js` | Replaced fake demo login with real email+password auth, added `/api/audit`, stopped sending `"default"`, guarded `getMyPasses()` to mock mode only. |
| **2. Cannot register as an organizer** | `POST /api/auth/verify` explicitly blocked any new signup with `role !== 'candidate'` (403). Also `User` model lacked `passwordHash` and unique `email`. | `Server/src/controllers/authController.js:37-44`, `Server/src/models/User.js:3-18` | Added `POST /api/auth/organizer/register` (with `ORGANIZER_INVITE_CODE` check) & `POST /api/auth/organizer/login`, plus `email` + `passwordHash` on `User` and `bcryptjs` hashing. |
| **3. Student name shows stale/hardcoded on dashboard** | `StudentApp.tsx:167` fell back to `'Aarav'` when `user?.name` was empty; `AuthContext` never refreshed `user` from `/api/auth/me` on boot. | `Client/src/student/StudentApp.tsx:167`, `Client/src/context/AuthContext.tsx:36-49` | Added `GET /api/auth/me` on boot in `AuthContext`, changed fallback from `'Aarav'` to `'Student'`, and required `name` on registration. |
| **4. QR code / pass is never generated** | `createPass()` sent `proofs` as a map and `docCiphertexts` with extra fields against `.strict()` Zod schema (400), and generated a random client `shortCode` not stored on the server. | `Client/src/lib/legacyApi.ts:341-417`, `Server/src/controllers/passesController.js:33-43`, `Server/src/models/Pass.js:29-49` | Formatted `proofs`/`docCiphertexts` to match `createPassSchema`, added unique 6-digit `shortCode` on `Pass` model, returned `shortCode` from `POST /api/passes`, and updated `GET /api/verify/:passId` to look up by ObjectId or `shortCode`. |
| **5. Organizer cannot create events or track check-ins/audit** | `EventForm.tsx` sent `date: "22 Dec 2026"` (non-ISO), `venue`, and `requiredDocs[].label`/`issuerPreferred` to `.strict()` `createEventSchema` (400). `UploadZone.tsx` also called `POST /api/events` as a student (403). `GET /api/events` returned `_id` while client read `id`. | `Client/src/organizer/EventForm.tsx:26-34`, `Client/src/student/UploadZone.tsx:160-174`, `Server/src/controllers/eventsController.js:18-23`, `Client/src/lib/legacyApi.ts:109-129` | Normalized `createEvent` payload (ISO date, stripped extra fields), mapped `_id -> id` in `getEvents`, removed `api.createEvent` from student `UploadZone.tsx`, added `GET /api/audit`, and passed real `eventId` to `getCheckIns`. |

---

## 2. Backend Route Inventory (`Server/src/`)

| Method | Full Path | Auth | Allowed Roles | Request Schema / Params | Response (`data`) | Models |
|---|---|---|---|---|---|---|
| `GET` | `/health` | No | Public | — | `{ status: 'ok' }` | — |
| `POST` | `/api/auth/student/register` | No | Public | `{ name, email, password (min 8), phone? }` | `{ token, user }` (201) | `User` |
| `POST` | `/api/auth/student/login` | No | Public | `{ email, password }` | `{ token, user }` | `User` |
| `POST` | `/api/auth/organizer/register` | No | Public (inviteCode) | `{ name, email, password (min 8), inviteCode, phone? }` | `{ token, user }` (201) | `User` |
| `POST` | `/api/auth/organizer/login` | No | Public | `{ email, password }` | `{ token, user }` | `User` |
| `GET` | `/api/auth/me` | JWT | Any authenticated | — | `{ user }` | `User` |
| `POST` | `/api/auth/otp` *(legacy)* | No | Public | `{ phone }` | `{ sent: true }` | — |
| `POST` | `/api/auth/verify` *(legacy)* | No | Public (candidate only) | `{ phone, otp, role?, name?, email? }` | `{ token, user }` | `User` |
| `GET` | `/api/vault` | JWT | `candidate` | — | `{ docs, merkleRoot }` | `Document`, `Vault` |
| `POST` | `/api/vault/docs` | JWT | `candidate` | `{ type, ciphertext, iv, sha256, merkleRoot, leaves, metadata? }` (strict) | `{ document, merkleRoot }` (201) | `Document`, `Vault` |
| `GET` | `/api/vault/docs/:id` | JWT | `candidate` | `id`: 24-hex ObjectId | `{ document }` | `Document` |
| `DELETE` | `/api/vault/docs/:id` | JWT | `candidate` | `id`: ObjectId; body `{ merkleRoot, leaves }` | `{ deletedId, merkleRoot }` | `Document`, `Vault` |
| `GET` | `/api/events` | JWT | Any authenticated | — | `{ events }` | `Event` |
| `POST` | `/api/events` | JWT | `admin`, `verifier` | `{ name, date (ISO), requiredDocs, verifierIds? }` (strict) | `{ event }` (201) | `Event` |
| `POST` | `/api/events/parse` | JWT | `candidate`, `admin` | `multipart/form-data` (`file`) | Parsed call letter fields | — |
| `GET` | `/api/events/:id` | JWT | Any authenticated | `id`: ObjectId | `{ event }` | `Event` |
| `GET` | `/api/events/:id/readiness` | JWT | `candidate` | `id`: ObjectId | `{ readiness, readinessPercentage, problems }` | `Event`, `Document` |
| `GET` | `/api/events/:id/checkins` | JWT | `admin`, `verifier` | `id`: ObjectId | `{ checkins }` | `Event`, `CheckIn` |
| `POST` | `/api/passes` | JWT | `candidate` | `createPassSchema` (strict) | `{ passId, shortCode }` (201) | `Pass`, `Vault`, `Event`, `AuditLog` |
| `GET` | `/api/passes/mine` | JWT | `candidate` | — | `{ passes }` | `Pass` |
| `POST` | `/api/passes/:id/revoke` | JWT | `candidate` | `id`: ObjectId | `{ passId, revoked: true }` | `Pass`, `AuditLog` |
| `GET` | `/api/verify/:passId` | JWT | `verifier`, `admin` | `passId`: ObjectId OR 6-digit `shortCode` | Pass verification bundle + `shortCode` | `Pass`, `Event`, `Document`, `AuditLog` |
| `POST` | `/api/verify/:passId/decision` | JWT | `verifier`, `admin` | `passId`: ObjectId OR `shortCode`; `{ decision, flags, note }` | `{ checkin }` (201) | `Pass`, `Event`, `CheckIn`, `AuditLog` |
| `GET` | `/api/audit` | JWT | `verifier`, `admin` | — | `{ entries }` | `AuditLog` |
| `GET` | `/api/issuer/public-key` | No | Public | — | `{ publicKey }` | — |
| `POST` | `/api/issuer/sign` | JWT | `verifier`, `admin` | — | Signed credential | — |

### Socket.IO & CORS
- **Auth:** `Server/src/services/socket.js` verifies `socket.handshake.auth.token` with `jwt.verify(token, env.JWT_SECRET)`.
- **Rooms:** `join:event` (`event:<id>`), `join:pass` (`pass:<id>`).
- **CORS:** `CLIENT_ORIGIN` comma-separated list in `Server/src/index.js`.
- **Rate limits:** 100 req / 15 min global; 10 req / 15 min on `/api/auth`.

---

## 3. Frontend → Backend Mapping Status

| Client Call (`Client/src/`) | Backend Route | Status (After Fix) |
|---|---|---|
| `authService.studentRegister` | `POST /api/auth/student/register` | **MATCH** |
| `authService.studentLogin` | `POST /api/auth/student/login` | **MATCH** |
| `authService.organizerRegister` | `POST /api/auth/organizer/register` | **MATCH** |
| `authService.organizerLogin` | `POST /api/auth/organizer/login` | **MATCH** |
| `authService.getMe` | `GET /api/auth/me` | **MATCH** |
| `api.getEvents` | `GET /api/events` | **MATCH** (maps `_id -> id`) |
| `api.createEvent` | `POST /api/events` | **MATCH** (ISO date, strict schema) |
| `api.getEventReadiness` | `GET /api/events/:id/readiness` | **MATCH** (adapted response) |
| `api.getCheckIns` | `GET /api/events/:id/checkins` | **MATCH** (requires real `eventId`) |
| `api.getVault` | `GET /api/vault` | **MATCH** |
| `api.addVaultDoc` | `POST /api/vault/docs` | **MATCH** (strict schema) |
| `api.deleteVaultDoc` | `DELETE /api/vault/docs/:id` | **MATCH** (`{ merkleRoot, leaves }`) |
| `api.createPass` | `POST /api/passes` | **MATCH** (returns `passId` + `shortCode`) |
| `api.getMyPasses` | `GET /api/passes/mine` | **MATCH** (student only) |
| `api.revokePass` | `POST /api/passes/:id/revoke` | **MATCH** |
| `api.verifyPass` | `GET /api/verify/:passId` | **MATCH** (ObjectId or 6-digit `shortCode`) |
| `api.submitDecision` | `POST /api/verify/:passId/decision` | **MATCH** |
| `api.getAuditLogs` | `GET /api/audit` | **MATCH** |
