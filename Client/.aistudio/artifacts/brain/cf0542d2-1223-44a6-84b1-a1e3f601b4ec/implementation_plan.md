# TrustPass — Encrypted Document Readiness & Pass Verification Frontend

TrustPass is an animation-rich, zero-knowledge document verification web application designed to eliminate event-day rejections caused by missing or mismatched paperwork. It unites a cinematic 9-scene scroll-driven landing showcase, a calm frosted-glass Student Vault, and a precision dark-HUD Organizer Console powered by real browser-side Web Crypto encryption and live pass verification.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The plan incorporates your confirmed preferences from Phase 1 alongside the full TrustPass specification. Please review the confirmed choices and the default backend mode below before we proceed to implementation.

- **Confirmed — Floating "Try the demo" Action**: Clicking the persistent floating "Try the demo" button opens a sleek quick-role picker modal allowing instant one-click entry into either the preloaded **Student** workspace or **Organizer** console (while still preserving full OTP sign-in and registration flows).
- **Confirmed — Live Local Pass Verification (Student ↔ Organizer)**: In mock mode, passes generated in the Student app (with real Web Crypto PIN key-wrapping, SHA-256 hashes, Merkle trees, and ECDSA signatures) persist to shared browser storage and broadcast updates via `BroadcastChannel` / `storage` events so the Organizer console can scan or enter the exact short code + PIN and watch live check-ins and revocations in real time.
- **Recommended Default — Backend & Mock Mode**: Since backend connectivity was left open, TrustPass will **default to Mock Mode** whenever `VITE_USE_MOCK=true` or `VITE_API_URL` is unset, ensuring every flow works immediately out of the box. Setting `VITE_API_URL` with `VITE_USE_MOCK=false` routes all requests directly to your live Node/Express backend and Socket.IO server without code changes.

---

## 1. Overview & Core Concept

- **What It Does**: Candidates upload their identity and academic documents once—encrypted client-side with Web Crypto—check instant readiness against an event's required checklist (including automated call-letter parsing and mismatch detection), and issue a time-limited, PIN-protected QR pass that can be revoked at any time. Event organizers configure events, scan candidate QR passes or short codes, run six automated cryptographic & policy checks, inspect decrypted documents on demand, record Approve/Flag/Reject decisions, and monitor a real-time check-in board and audit log.
- **Target Audience / Personas**:
  - **Candidates / Students**: Preparing for campus placement drives, admissions counseling, and high-stakes interviews where one forgotten paper or name mismatch can forfeit an opportunity.
  - **Event Organizers / Verifiers**: Managing verification desks handling hundreds of document bundles who need deterministic authenticity checks, fast throughput, and an immutable audit trail.
- **Key Value**: Zero plaintext ever leaves the user's device; candidates catch missing papers and mismatches before arriving at the venue; organizers replace slow manual desk inspections with one verifiable scan.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Cinematic Landing & Role-Synced Story (`/`)**:
   - Visitors experience a 9-scene Lenis-smoothed, GSAP ScrollTrigger-pinned narrative cycling across intentional surface chapters: **Black → Mint Paper Flood → Cream → Dark HUD Scanner → Dark Violet-Black → Cream**.
   - A top header with a persistent **Student | Organizer** segmented role switch dynamically updates hero CTA copy/targets and pre-selects the matching workflow tab in the "Two sides, one pass" showcase. Past the hero, a floating frosted navigation pill appears centered at the top.
   - Clicking **"Try the demo"** launches the quick-role modal to jump straight into a seeded Student or Organizer session.
2. **Split-Screen OTP Authentication (`/signin`, `/register`)**:
   - Left pane displays a dark ambient stage with five slowly floating 3D `DocCard` artifacts. Right pane houses role selection (`Student` | `Event organizer`), registration details (name, phone, email), and a 6-box auto-advancing OTP input (with paste support and `"Demo code 123456"` hint) routing directly to the authenticated workspace by role.
3. **Student App — Frosted Glass Workspace (`/student`)**:
   - Light, calm pastel atmosphere (`#E9ECF4` → `#F6F1F7`) crossed by a soft blurred diagonal prismatic streak. On mobile it fills the viewport with thumb-friendly ergonomics; on desktop it pairs a centered `430px` phone-width primary workflow column beside a live readiness & vault overview pane.
   - Students tap the expandable event card (`layoutId` morph) to inspect required documents, status indicators, and cross-document mismatch alerts; drag-and-drop or capture files in the dashed upload zone with a 3-step animated pipeline (*Hashing → Encrypting → Added to your vault*); parse call letters into structured checklists; tap horizontal suggestion chips or the bottom glass command bar; and open a drag-to-dismiss **Generate Pass** bottom sheet featuring event selection, expiry (`1h`, `6h`, `12h`), a keyboard-accessible 4–6 digit PIN keypad, live QR + 6-digit short code + countdown timer, instant revocation, and pass history.
4. **Organizer Console — Dark Precision HUD (`/organizer`)**:
   - Deep `#0B0B0C` canvas with subtle `40px` engineering grid lines, crosshair corner ticks, Doto dot-matrix counters, and JetBrains Mono labels.
   - Four dedicated tabs: **EVENTS** (create event, mandatory requirement chip builder, call-letter parser upload), **SCAN** (live QR camera scanner + manual short code & PIN entry + one-click sample/recent pass picker, 6 animated cryptographic verification stamps, decrypted document preview, tamper simulation shake, and Approve/Flag/Reject actions), **CHECK-INS** (live Socket.IO / cross-tab synced board with Doto counters and decision filters), and **AUDIT** (searchable chronological viewer log).

### Visual Identity & Theme

- **Aesthetic Direction**: Three purposefully distinct yet connected worlds—high-contrast editorial kinetic storytelling on the landing page, serene translucent glassmorphism in the Student app, and tactical instrument-grade dark HUD in the Organizer console and Scanner scene.
- **Color Palette & Tokens**:
  - Core surfaces: `--color-ink: #000000`, `--color-ink2: #0B0B0C`, `--color-grid: #1A1A1C`, `--color-paper: #C9F7DF` (organic blob flood), `--color-cream: #F4F1EA`.
  - Semantic accents: `--color-mint: #7CF0B4` (verified / active), `--color-amber: #FF9F43` (self-declared / scanner laser / primary HUD highlight), `--color-rose: #FF6B81` (tampered / rejected / missing).
  - Document card back palette (8 muted architectural tones): Slate `#3B5B8C`, Rust `#B5653A`, Sage `#5F8F6B`, Violet `#7A5CA8`, Mustard `#C9A23F`, Teal `#2F7F86`, Rose `#B35A7A`, Graphite `#3A3A3F`.
  - Phone hardware finish: Brushed copper metallic gradient (`135deg, #F2A268 → #C8733B → #8E4B22 → #E9965A`) for the Quadrix scanner scene and graphite/silver finishes for landing scenes 3 and 5.
- **Typography & Hierarchy**:
  - **Display**: `Instrument Serif` (uppercase, `-0.02em` tracking, `0.9` line-height, `clamp(48px, 8.2vw, 160px)`, `text-wrap: balance`).
  - **UI & Prose**: `Geist` (`16px/24px` body, calm medium weight for Student greetings).
  - **HUD Titles & Counters**: `Doto` dot-matrix display for scanner headers, countdowns, and live check-in totals (`tabular-nums`).
  - **HUD Labels & Hashes**: `JetBrains Mono` (`11px` uppercase `tracking-wider` for verification stamps, Merkle roots, and metadata).
- **Radii & Motion Discipline**:
  - Cards `14px`, glass surfaces `28px`, pills `9999px`.
  - **Landing motion**: Exclusively GSAP 3.13+ (`ScrollTrigger`, `SplitText`, `Flip`, `ScrollToPlugin`) synced with Lenis (`power3.out` / `expo.out` entrances, `none` easing on scrubbed timelines, compositor-only `transform` and `opacity`).
  - **App UI motion**: Exclusively Motion / Framer Motion (`layoutId` shared element transitions, drag-to-dismiss sheets, staggered upload & stamp reveals).
  - **Accessibility & Performance**: `ScrollTrigger.matchMedia` scales down to 8 `DocCard`s on `<768px`, disables pointer parallax on touch, and shortens pins by ~40%; `prefers-reduced-motion` renders a static, immediately legible layout without pinning, flood masks, or idle drift. Heavy landing scenes load lazily via `React.lazy`.

---

## 3. Key Product Decisions & Trade-Offs

- **Tailwind v4 Theme Tokens + Font Guarantee**:
  - *Chosen Approach*: Configure all exact TrustPass tokens (colors, card palette, typography families, custom radii, copper gradients) natively in Tailwind CSS v4's `@theme` block alongside `@fontsource` imports and Google Fonts stylesheet fallback for `Instrument Serif`, `Doto`, `JetBrains Mono`, and `Geist`.
  - *Why*: Matches the pre-installed Vite 8 + Tailwind v4 build pipeline cleanly with zero PostCSS/v3 downgrade friction while guaranteeing every typographic face loads accurately before `ScrollTrigger.refresh()`.
  - *Alternatives Considered*: Downgrading Tailwind to v3.4, which risks breaking `@tailwindcss/vite` and Vite 8 compatibility.
- **Real Web Crypto API End-to-End (Even in Mock Mode)**:
  - *Chosen Approach*: Implement working browser-native Web Crypto primitives—SHA-256 file hashing, AES-GCM file encryption/decryption, deterministic binary Merkle tree construction & proof verification, PBKDF2 + AES-KW / AES-GCM PIN key wrapping/unwrapping, and ECDSA P-256 pass signing/verification.
  - *Why*: Ensures cryptographic hashes, Merkle roots, PIN verification failures, and tamper detection (mutating a leaf hash turns the verification check red with a glitch shake) are genuinely computed rather than faked strings.
  - *Alternatives Considered*: Static dummy strings, which would fail to demonstrate real PIN unlocking or Merkle tamper proofs.
- **Unified API Client with Live Local Sync (`VITE_USE_MOCK`)**:
  - *Chosen Approach*: Route all REST calls through an Axios abstraction supporting the exact TrustPass API contract (`{ success, data?, error? }` with JWT `Authorization: Bearer` headers). In mock mode, state persists in `localStorage` and synchronizes across browser tabs via `BroadcastChannel` to emulate Socket.IO `checkin:new` and `pass:revoked` events.
  - *Why*: Lets a single user generate a real encrypted QR pass in `/student` and immediately verify, decrypt, tamper-test, or approve it in `/organizer`—while flipping `VITE_USE_MOCK=false` seamlessly connects to the live Node/Express + Socket.IO backend.
  - *Alternatives Considered*: Static isolated mock arrays, which would prevent verifying newly generated Student passes in the Organizer scanner.
- **Pure CSS 3D Phone Hardware (`<Phone3D />`)**:
  - *Chosen Approach*: Construct a six-face CSS 3D object (`perspective: 1600px`, `transform-style: preserve-3d`) with front glass reflection, dynamic island, 8px copper/graphite side extrusions, rear camera cluster with glossy radial gradients, 3×3 dot emblem plate, ground shadow ellipse, and screen themes (`light`, `mono` CRT green `#9BB58A`, `dark` mint) with 120ms CRT flicker transitions.
  - *Why*: Zero WebGL bundle bloat, crisp React JSX screens (`<PassScreen />` and `<VerifyScreen />`) rendered live inside the phone, and silky GSAP scrub rotation (`0° → 180° → 0°`) plus click-to-rotate and pointer tilt via `gsap.quickTo`.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### System & Component Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                           TrustPass Application                            │
│  [AuthContext (JWT + Role)]  [RoleContext (Student | Organizer)]  [Router] │
└───────────────┬─────────────────────────────┬──────────────────────────────┘
                │                             │
      ┌─────────▼──────────┐        ┌─────────▼───────────────────────────┐
      │   Public Routes    │        │          Protected Routes           │
      │  /  /signin        │        │  /student         /organizer        │
      │     /register      │        │  (candidate)      (verifier|admin)  │
      └─────────┬──────────┘        └───────┬───────────────────┬─────────┘
                │                           │                   │
    ┌───────────▼───────────┐   ┌───────────▼──────────┐  ┌─────▼────────────┐
    │   9-Scene Landing     │   │  Student Frosted UI  │  │ Organizer Dark   │
    │ (Lenis + GSAP Scroll) │   │   (Framer Motion)    │  │ HUD Console      │
    │                       │   │                      │  │                  │
    │ • Header + RoleSwitch │   │ • Greeting + Ring %  │  │ • EVENTS Builder │
    │ • Scene 1: Hero (18   │   │ • Expandable Event   │  │   & Letter Parse │
    │   3D DocCards)        │   │   Readiness Card     │  │ • SCAN (QR Cam + │
    │ • Scene 2: Converge   │   │ • 3-Step Encrypted   │  │   Manual + PIN + │
    │ • Scene 3: SVG Blob   │   │   Upload Zone        │  │   6 Check Stamps │
    │   Flood + Phone3D     │   │ • Suggestion Chips & │  │   & Decryptor)   │
    │ • Scene 4: Statement  │   │   Glass Command Bar  │  │ • CHECK-INS Live │
    │   & 5 "Made for" Rows │   │ • Vault Doc Grid     │  │   Socket Board   │
    │ • Scene 5: Tiny World │   │ • Drag-to-Dismiss    │  │ • AUDIT Trail    │
    │ • Scene 6: Quadrix    │   │   PassSheet (PIN +   │  │   Viewer Table   │
    │   Scanner (Flip/Laser)│   │   QR + Countdown)    │  └────────┬─────────┘
    │ • Scene 7: 4 Proof    │   └───────────┬──────────┘           │
    │   Cards               │               │                      │
    │ • Scene 8: Two Sides  │               └──────────┬───────────┘
    │ • Scene 9: FAQ + CTA  │                          │
    │ • Demo Role Modal     │        ┌─────────────────▼─────────────────┐
    └───────────────────────┘        │   Web Crypto & Service Layer      │
                                     │ • SHA-256, AES-GCM, Merkle Tree   │
                                     │ • PIN PBKDF2 Wrap, ECDSA Sign     │
                                     │ • Axios API Client (Live | Mock)  │
                                     │ • Socket.IO / BroadcastChannel    │
                                     └───────────────────────────────────┘
```

### Data Model & State

- **Auth & Session**: `{ token, user: { id, name, phone, email, role: 'candidate' | 'verifier' | 'admin' } }` stored in React context and `localStorage`, attached as `Authorization: Bearer <token>` on every API request.
- **Role Preference**: `'student' | 'organizer'` persisted in context + `localStorage`, binding the landing header switch, hero CTA label/destination, "Two sides, one pass" active tab, and default registration role.
- **Vault Document**: `{ id, type, title, trustLevel: 'issuer_verified' | 'self_declared', sizeBytes, uploadedAt, sha256, iv, ciphertext, merkleRoot, leaves, metadata: { holderName, idNumber, issueDate, dimensions, fileName, mimeType } }`.
- **Event & Readiness**: `{ id, name, date, venue, requiredDocs: [{ type, label, mandatory }], readiness: { scorePercent, readyCount, totalCount, items: [{ type, status: 'ready' | 'self_declared' | 'missing' | 'problem', note }], mismatches: [{ field, docs, detail }] } }`.
- **Pass Artifact**: `{ id, shortCode, eventId, eventName, candidateName, merkleRoot, proofs, docCiphertexts, wrappedPassKey, salt, publicKey, signature, ttlMinutes, expiresAt, revokedAt, status: 'active' | 'revoked' | 'expired' }`.
- **Verification, Check-Ins & Audit**: Six structured verification checks (`signatureValid`, `rightEvent`, `notExpiredOrRevoked`, `merkleProofsMatch`, `issuerSignatures`, `requiredListComplete`), live check-in entries (`approved` | `flagged` | `rejected`), and audit logs (`timestamp`, `verifierName`, `passShortCode`, `candidateName`, `action`, `documentsViewed`).

### Interactive Component & State Mapping

- **Landing Header, RoleSwitch & Floating "Try the demo" Modal**: Clicking the segmented role switch updates shared role context, morphs the hero CTA (`Upload my documents` → `/register?role=student` vs `Create an event` → `/register?role=organizer`), and switches Scene 8's tab. Scrolling past Hero transitions the floating frosted nav bar in; Scene 3's mint flood inverts header ink to black for WCAG AA contrast. Clicking "Try the demo" opens a modal with direct one-click Student or Organizer demo sign-in.
- **Landing Scroll Scenes (1–9) & `<Phone3D />` / `<DocCard />`**:
  - Scene 1 animates SplitText headline characters on load, drifts 18 3D `DocCard`s (8 on `<768px`) with depth blur and `gsap.quickTo` pointer parallax.
  - Scene 2 scrubs cards spiraling into a single flipped TrustPass summary card on the left while staggering 4 editorial lines on the right.
  - Scene 3 scrubs an SVG `feTurbulence` + `feDisplacementMap` mask scaling from the card to flood `#C9F7DF`, ticks the ghost countdown, and rises `<Phone3D />` with `<PassScreen />`.
  - Scenes 4–5 slide up the cream statement sheet with 5 scrubbed "Made for" rows, then pin `<Phone3D />` (`<VerifyScreen />`) splitting `"ONE SCAN."` and `"NO REJECTIONS."`.
  - Scene 6 (Quadrix Scanner) cycles `<Phone3D variant="copper" />` across `light → mono → dark` every 4s with a 120ms CRT flicker, scrubs a 180° flip to reveal the camera cluster, sweeps an amber laser line across the screen, launches 9 document tiles into the right HUD column incrementing `0/9 → 9/9` in Doto, stamps `"ALL CLEAR"`, supports click-to-rotate, and includes an interactive `"SIMULATE TAMPER"` button that turns a row red (`MARKSHEET ▸ ALTERED ✕`) with a glitch shake.
  - Scenes 7–9 render the 4 violet-to-black proof cards with `DocCard` compositions, Framer Motion animated workflow tabs, and 8 keyboard-accessible FAQ accordions + dual registration CTA + footer.
- **Student App (`/student`)**:
  - Expanding `EventCard` triggers a Framer `layoutId` transition revealing per-document status icons and mismatch warnings fetched from `GET /api/events/:id/readiness`.
  - Dropping/selecting a file in `UploadZone` runs Web Crypto `hash()` + `encrypt()` + `buildMerkle()` across 3 visual stages (*Hashing → Encrypting → Added to your vault*), posts to `POST /api/vault/docs`, updates readiness immediately, and animates the new card into `DocGrid` (with delete support). Uploading a call letter calls `POST /api/events/parse` and streams extracted requirements item by item.
  - Suggestion chips and `CommandBar` trigger focused upload dialogs, mismatch inspection, or open the drag-to-dismiss `PassSheet`.
  - `PassSheet` lets students pick an event, choose expiry (`1h`/`6h`/`12h`), enter a 4–6 digit PIN via keyboard or tactile keypad, wraps the pass key via Web Crypto, signs the pass, calls `POST /api/passes`, renders the live QR (`qrcode.react`) + 6-digit short code + ticking countdown, supports `POST /api/passes/:id/revoke`, and displays pass history.
- **Organizer Console (`/organizer`)**:
  - **EVENTS**: Builds events with custom/parsed document requirements (`POST /api/events`, `POST /api/events/parse`) and updates available events across both consoles.
  - **SCAN**: Accepts live QR scan (`@yudiel/react-qr-scanner`), manual 6-digit short code + PIN, or quick-select from recently generated passes; invokes `GET /api/verify/:passId`, runs client-side Merkle proof + signature + PIN unwrap verification, animates the 6 check stamps sequentially, renders decrypted document previews, supports tamper simulation, and commits `Approve` / `Flag` / `Reject` via `POST /api/verify/:passId/decision`.
  - **CHECK-INS & AUDIT**: Subscribes to `checkin:new` and `pass:revoked` (Socket.IO in live mode, `BroadcastChannel` + `storage` listener in mock mode) to update Doto KPI counters, filterable check-in rows, and audit viewer logs instantaneously.

### Key Sequences & Build Execution Order

Following Section 13 of your specification, execution will proceed cleanly through every milestone with verification at the end:
1. Core design tokens, `@fontsource` fonts, GSAP/Lenis setup, Web Crypto module, unified API/mock layer, router, Auth/Role contexts, Header/RoleSwitch, and split-screen Sign In / Register pages.
2. Frosted-glass Student App (`EventCard`, `UploadZone`, `DocGrid`, `CommandBar`, `PassSheet`, live QR & countdown).
3. Dark-HUD Organizer Console (`EventForm` + call letter parser, `Scan` + 6-check verifier & decryptor, live `CheckInBoard`, `AuditTable`).
4. Reusable 3D `DocCard` and pure-CSS 3D `Phone3D` (`PassScreen`, `VerifyScreen`) components.
5. Landing Scenes 1–3 (`Hero`, `Converge`, `FloodPhone` with SVG organic blob mask).
6. Landing Scenes 4–9 (`Statement`, `TinyWorld`, Quadrix `Scanner`, `FourCards`, `TwoSides`, `Faq`, `Footer`, and Demo Modal).
7. Responsive & accessibility audit (`390px`, `768px`, `1280px`, `1920px`), `prefers-reduced-motion` static fallback, lazy scene loading, documentation checklist, and full TypeScript + Vite production build verification.
