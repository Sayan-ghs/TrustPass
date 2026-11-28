# TrustPass Frontend Audit

Read-only audit of `Client/src` and its Vite configuration. Endpoint behavior is
compared with the current backend contract in [API_CONTRACT.md](./API_CONTRACT.md).

## Framework and environment

- React 19 + TypeScript, built with Vite 8; routing uses React Router.
- Vite environment variable prefix: `VITE_`.
- Recognized frontend variables:
  - `VITE_API_URL`: backend origin/base URL. Live service URLs append `/api/...`,
    so set this to the origin only (for example `http://localhost:8000`), not
    `http://localhost:8000/api`.
  - `VITE_USE_MOCK=true`: force local mock services.
- `USE_MOCK` in `Client/src/lib/api.ts:27-29` is also true whenever
  `VITE_API_URL` is empty, even if `VITE_USE_MOCK=false`.
- The `Client/package.json:7` development command starts Vite on port `3000`.
  The Phase B audit found the backend default `CLIENT_ORIGIN` was
  `http://localhost:5173`; Phase C aligned the backend default/example with
  `http://localhost:3000` and explicitly allowed the `Authorization` header.

## Routes, roles, and data ownership

| Frontend route | Intended role | Main data/UI components |
|---|---|---|
| `/` | Public landing | `pages/Landing.tsx` composes the marketing scenes, `Header`, role switch, and demo modal. No backend requests are made on this route. |
| `/signin` | Public; selects student or organizer | `pages/SignIn.tsx` calls OTP methods from `lib/api.ts`; session is set through `AuthContext`. |
| `/register` | Public; selects student or organizer | `pages/Register.tsx` calls the same OTP methods and session flow. |
| `/student` | `candidate` | `student/StudentApp.tsx` loads events, vault, passes, readiness; `EventCard` displays readiness; `UploadZone` uploads and parses; `DocGrid` displays/deletes documents; `PassSheet` creates/revokes passes. |
| `/organizer` | `verifier` or `admin` | `organizer/OrganizerApp.tsx` has EVENTS, SCAN, CHECK-INS and AUDIT tabs. `EventForm`, `Scan`, `CheckInBoard`, and `AuditTable` render those views. Optional query parameters `tab`, `code`, `pin` select a tab and prefill scanner inputs. |
| `*` | Public fallback | `pages/NotFound.tsx`. |

`router.tsx:25-42,50-72` enforces roles in the client. Backend role values are
already used by `types.ts`: `student` must map to `candidate`; `organizer` /
`event organizer` must map to `verifier`; `admin` also enters `/organizer`.
The landing role selector is a separate preference and is not authorization.

## Auth, state, and request behavior

- `context/AuthContext.tsx:17-46` persists the token and user as
  `trustpass_token` and `trustpass_user` in localStorage. It restores these on
  mount but does not validate/refresh the token against the server.
- `setSession` and `logout` only mutate localStorage and React state.
  `quickDemoLogin` always loads the mock store and manufactures a fake token
  (`AuthContext.tsx:51-66`); it is used by the demo modal and cross-role
  dashboard buttons even when live mode is selected.
- `context/RoleContext.tsx:11-29` independently persists the landing page's
  student/organizer display preference.
- `lib/api.ts:31-41` creates an Axios client and adds a bearer token in a
  request interceptor. There is no response interceptor, session clearing on
  `401`, or `{ success, data, error }` unwrapping/error conversion. Service
  methods return raw Axios response data; rejected HTTP requests can escape
  components which do not catch them.
- `App.tsx` installs `react-hot-toast` globally, but loading, empty, and error
  handling is per-screen rather than a global request-state mechanism.
  Student startup has one loading skeleton; most failures are only handled
  where an individual component explicitly checks or catches them.
- All API calls are centralized in `lib/api.ts`; the only non-HTTP live
  transport is `lib/socket.ts`. There is no direct `fetch` usage in the
  application flows.

## Mock, hardcoded, and API-backed behavior

### Mock data and demo-only values

- `mocks/data.ts:35-345` has the document catalog and seeded event, candidate
  vault documents, check-ins, and audit entries. The fixtures include fabricated
  names, IDs, SHA-256 values, issuer status, and metadata.
- `mocks/data.ts:350-424` generates a sample pass with the fixed demo PIN
  `2468`, pass ID `pass-demo-842916`, short code `842916`, and a sample
  cryptographic payload. `:427-492` seeds/loads and saves the mock store in
  localStorage and broadcasts mock events; `:498-560` computes mock readiness
  and mismatch results.
- Every service in `lib/api.ts:64-587` has a mock branch. It mutates this
  browser-local store instead of the server. `VITE_USE_MOCK=true` or no
  `VITE_API_URL` activates those branches.
- Auth examples: `pages/SignIn.tsx:15-19` starts with a sample phone and
  preselected student role; `pages/Register.tsx:18-25` starts with sample
  student/organizer names, emails, and phone. `components/AuthSplitShell.tsx:7-70`
  displays fabricated sample document/pass cards. `components/DemoRoleModal.tsx:42-47,120-130`
  advertises mock users and pass/PIN values.
- Upload examples: `student/UploadZone.tsx:93-138` infers issuer verification
  from catalog metadata or filename text and manufactures metadata; `:305-314`
  creates a synthetic sample `File`. These are demo behavior, not issuer
  verification by the backend.
- Event examples: `organizer/EventForm.tsx:25-34` prepopulates a fake date,
  venue, and required-document list; `:206-213` constructs a synthetic call
  letter file. `student/UploadZone.tsx:305-314` offers another sample letter.
- Scanner examples: `organizer/Scan.tsx:62-63,157-162,293-310,403-404` prefills
  the fixed short code/PIN. `:351-379` renders passes and PIN hints as if
  available to organizers; that depends on mock data.
- The pass PIN is retained as `demoPinHint`, displayed in pass history and
  inserted into the scanner URL (`student/PassSheet.tsx:174,207,513-516`). This
  exposes the PIN in the page URL/history and UI; it must not be used in the
  live flow.
- The promotional landing components use hardcoded/example content rather
  than backend data: `landing/Hero.tsx:22-320`, `Converge.tsx:5-117`,
  `FloodPhone.tsx:8-29`, `Statement.tsx:6-86`, `TinyWorld.tsx:6-21`,
  `Scanner.tsx:15-39`, `FourCards.tsx:6-82`, `TwoSides.tsx:16-145`,
  `Faq.tsx:6-58`, `components/PassScreen.tsx:28-36`,
  `components/VerifyScreen.tsx:4-17`, and `components/AuthSplitShell.tsx:7-70`.
  These pages are illustrations; the animated “verified”, all-clear, counts,
  and countdowns are not live verifications.

### Current API calls and observed compatibility gaps

| Frontend service / location | Live endpoint currently called | Contract mismatch or issue |
|---|---|---|
| `api.requestOtp` / `api.verifyOtp` (`lib/api.ts:64-105`), used by Sign In and Register | `POST /api/auth/otp`, `POST /api/auth/verify` | UI always submits selected role. Phase C now permits a selected role when it matches an existing OTP-verified account; new public OTP signup remains candidate-only. Registration name/email are sent but backend does not persist them. OTP is hardcoded in UI copy/mock behavior. |
| `api.getEvents` / `api.createEvent` (`:107-142`) | `GET /api/events`, `POST /api/events` | Backend wraps the array as `data.events`; frontend treats `data` as `EventItem[]`. Create requires `{ event }`, and its schema allows only `name`, `date`, `requiredDocs[{type,mandatory,notes}]`, `verifierIds`; current UI adds unsupported `venue`, `label`, `issuerPreferred`. The event list endpoint returns all active events, not only the organizer's own. |
| `api.parseCallLetter` (`:144-180`) | `POST /api/events/parse` multipart `file` | Backend returns `requiredDocs` and `fallback`; UI expects eventName/date/venue and labeled requirements and drops the fallback flag. |
| `api.getEventReadiness` (`:182-191`) | `GET /api/events/:id/readiness` | Backend returns `readiness`, `readinessPercentage`, `problems`; UI expects `items`, `scorePercent`, `readyCount`, `totalCount`, `mismatches`. Server status values use `self-declared`; frontend type uses `self_declared`. |
| `api.getVault` / `api.addVaultDoc` / `api.deleteVaultDoc` (`:194-253`), used by StudentApp and UploadZone | `GET /api/vault`, `POST /api/vault/docs`, `DELETE /api/vault/docs/:id` | Backend list is `{ docs, merkleRoot }`; frontend expects an array. Strict backend add schema rejects frontend-only root fields (`title`, `sizeBytes`, `trustLevel`) and metadata fields (`holderName`, `idNumber`, `issuer`, `issueDate`, `fileName`, `mimeType`, etc.) instead of the backend's `name`, `dob`, `fileSizeKB`, `issuedOn`, `expiresOn`. Delete currently sends no updated vault root/leaves. |
| `api.createPass` / `api.getMyPasses` / `api.revokePass` (`:256-361`), used in PassSheet and Scan | `POST /api/passes`, `GET /api/passes/mine`, `POST /api/passes/:id/revoke` | Pass creation sends extra strict-schema fields (`passId`, `leaves`, `expiresAt`, `demoPinHint`), an object keyed proofs instead of the required proof array, and ciphertext entries with unsupported fields. Backend returns only `passId`, not a full pass; no server-generated short code exists. `/mine` is candidate-only and not available to the verifier scanner, and returns `{ passes }`, not an array of the frontend's `PassArtifact`. |
| `api.verifyPass` (`:364-506`), used by Scan | `GET /api/verify/:passId` | Backend path accepts a MongoDB pass ID, not the mock six-digit code. Response contains pass fields and document trust metadata, but not the frontend's `VerificationResult`, shortCode, or precomputed six checks. Current six-check calculation is in the mock branch only; live mode does not decrypt/verify the backend response. `410` is not shown with a specific expired/revoked message. |
| `api.submitDecision` (`:508-560`), used by Scan | `POST /api/verify/:passId/decision` | Backend returns `{ checkin }`; frontend expects a `CheckInEntry` directly. The backend check-in lacks mock-only `shortCode`, `eventName`, and candidate details. |
| `api.getCheckIns` (`:563-574`), used by OrganizerApp | `GET /api/events/:id/checkins` | Initial load calls it without an event ID and substitutes literal `default`, which is not a MongoDB ID. Backend response is `{ checkins }`, not a raw array; event ID is required and access is event-scoped. |
| `api.getAuditLogs` (`:577-587`), used by OrganizerApp and after socket events | `GET /api/audit` | No `/api/audit` route exists in the backend. The backend writes audit logs internally but exposes no audit-list endpoint. |
| `api` issuer support | Not implemented | Required integrations are `GET /api/issuer/public-key` and `POST /api/issuer/sign`; no service or document action calls them. |
| `lib/socket.ts:15-77`, used by OrganizerApp | Socket.IO connection to `VITE_API_URL` (or frontend origin) | Listeners are installed but no `join:event` / `join:pass` room request is sent. The server emits only to rooms, so live check-ins/revocations will not arrive over Socket.IO. If `VITE_API_URL` is unset, the fallback points to the frontend origin. Mock mode instead uses BroadcastChannel/window events. |

All relevant call sites: `student/StudentApp.tsx:56-102`,
`student/UploadZone.tsx:76-162`, `student/PassSheet.tsx:161-207`,
`organizer/OrganizerApp.tsx:53-80,208`,
`organizer/EventForm.tsx:58-86`, and `organizer/Scan.tsx:81-189`.

## Client cryptography

`src/crypto/index.ts` uses the browser Web Crypto API:

- SHA-256 (`hash`, lines 52-56), AES-GCM encrypt/decrypt (68-103), binary
  Merkle construction/proofs (106-175), PBKDF2-SHA-256 (60,000 iterations)
  plus AES-GCM PIN wrapping (177-255), and ECDSA P-256 pass signing and
  verification (257-307).
- Base64 conversion helpers are private functions at lines 20-37. There is no
  exported generic `toBase64`/`fromBase64`.
- `buildMerkle` preserves its input order; it does not sort leaves. The upload
  caller appends the new digest to whatever order the current vault returns.
- Vault upload generates an AES key and encrypts the file in
  `student/UploadZone.tsx:99-105`, but does not persist or wrap that key, so the
  stored vault ciphertext cannot later be decrypted by the student client.
- Pass generation in `student/PassSheet.tsx:105-159` encrypts a canonical JSON
  subset of metadata, not the source document bytes; it includes every vault
  document rather than filtering to the event's required documents. It hashes
  this JSON again rather than reusing each vault document's stored SHA-256.
- There is no helper to verify issuer signatures against `/api/issuer/public-key`.
  The only live-mode verification call does not invoke the existing browser
  signature/Merkle helpers to construct the six UI checks.

## Screen/action to backend endpoint mapping

| Screen / action | Endpoint or transport to use | Contract notes |
|---|---|---|
| Sign in / request OTP | `POST /api/auth/otp` | Body `{ phone }`; demo implementation returns sent status. |
| Sign in / verify OTP | `POST /api/auth/verify` | `{ phone, otp, role? }`; map student to `candidate`, organizer to `verifier`. Current backend rejects a supplied verifier role. |
| Register | Same two auth endpoints | Backend OTP signup creates candidates only and currently ignores submitted name/email. Organizer accounts need to be provisioned or the backend signup policy changed. |
| Student startup: event list | `GET /api/events` | Normalize `data.events` and Mongo `_id` to UI event model. |
| Student startup: vault list/root | `GET /api/vault` | Normalize `data.docs`; retain `data.merkleRoot`; ciphertext is intentionally absent. |
| Student startup: passes | `GET /api/passes/mine` | Candidate only; normalize `data.passes`. |
| Student readiness and event selection | `GET /api/events/:id/readiness`; optionally `GET /api/events/:id` | Map backend readiness/problemlist fields and hyphenated status values to UI types. |
| Student upload | `POST /api/vault/docs` | Submit only supported fields: type, ciphertext, iv, sha256, allowed metadata, merkleRoot, leaves. |
| Student document detail/decrypt | `GET /api/vault/docs/:id` | Returns ciphertext; student-side AES key must be recoverable locally. |
| Student delete | `DELETE /api/vault/docs/:id` | Send `{ merkleRoot, leaves }` as the request body after rebuilding the vault tree. |
| Call-letter parsing | `POST /api/events/parse` multipart field `file` | Response supplies requiredDocs/fallback only; event name/date/venue must be provided separately. |
| Save parsed checklist/create organizer event | `POST /api/events` | Verifier/admin only; body must match strict event schema, without venue/label/issuerPreferred. Candidate cannot persist an event with this endpoint. |
| Mock issuer key and signing | `GET /api/issuer/public-key`; `POST /api/issuer/sign` | Sign request `{ userId?, sha256, type }`; refresh `GET /api/vault` afterward. |
| Generate candidate pass | `POST /api/passes` | Use current vault root; `proofs` must be an array of `{docType,sha256,proof}` and `docCiphertexts` an array of `{docType,ciphertext,iv}`. Server response is only `{passId}`. |
| Revoke candidate pass | `POST /api/passes/:id/revoke` | Pass owner only; listen in the authorized pass room for `pass:revoked`. |
| Organizer scans QR | `GET /api/verify/:passId` | QR must provide the MongoDB pass ID; short-code lookup is not implemented. Requires verifier/admin authorized for the event. |
| Organizer verification keys/checks | `GET /api/issuer/public-key` plus client Web Crypto | Verify issuer signatures, pass signature, event ID, expiry/revocation, Merkle proofs, and required-list completeness locally. |
| Organizer records decision | `POST /api/verify/:passId/decision` | Body `{ decision, flags, note }`; normalize `data.checkin`. Handle `410` revoked/expired distinctly. |
| Organizer check-in list | `GET /api/events/:id/checkins` | Requires an actual event ID; normalize `data.checkins`. |
| Organizer live board | Socket.IO `join:event` then listen to `checkin:new` and `pass:revoked` | Join must be authorized; map socket payloads to the board model. |
| Organizer audit table | **No current endpoint** | Backend has audit-write behavior but no read route. A backend addition or removal of this UI data dependency is required. |

## Key blockers before wiring

1. Service response unwrapping/model normalization is needed for nearly all
   live requests; the present API types mostly describe mock data, not backend
   contract shapes.
2. Organizer OTP role submission conflicted with backend candidate-only public
   OTP signup / role verification rules.
3. The vault upload/delete request bodies, event creation/parser, and pass
   payloads are incompatible with strict backend schemas.
4. Backend has no pass short-code lookup, organizer pass list, or audit-list
   endpoint. The live scanner must use pass IDs; audit UI cannot be live-backed
   without a narrowly scoped backend endpoint or a frontend scope change.
5. Socket room joins and live-mode cryptographic verification are missing.
6. The live UI must not expose a PIN in query parameters or persist a PIN hint.
