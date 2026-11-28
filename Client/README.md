# TrustPass Frontend

Zero-knowledge document readiness and pass verification frontend built with React, Vite, Tailwind CSS, GSAP 3.13+ (`ScrollTrigger`, `SplitText`, `Flip`, `ScrollToPlugin`), Lenis smooth scroll, Motion (`motion/react`), Web Crypto API, and Socket.IO.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Mock Mode vs. Live Backend

- **Default (Mock Mode)**: Runs out of the box when `VITE_USE_MOCK=true` or `VITE_API_URL` is empty. Uses real browser Web Crypto (`SHA-256`, `AES-256-GCM`, binary Merkle proofs, `PBKDF2` PIN key wrapping, `ECDSA P-256` pass signing) and syncs passes, check-ins, and revocations across tabs via `localStorage` + `BroadcastChannel`.
- **Live Backend**: Set `VITE_API_URL=https://your-backend.example.com` and `VITE_USE_MOCK=false` in `.env`.
- **Demo Credentials**:
  - OTP verification code: `123456`
  - Preloaded active sample pass: Short Code `842916` · PIN `2468`
  - Or click **Try the demo** at the bottom of the landing page to enter either Student or Organizer mode in one click.

## Responsive & Screenshots Verification Checklist

- [ ] **Landing — Scene 1 Hero (`1920px`, `1280px`, `768px`, `390px`)**: SplitText headline rise, 18 floating 3D `DocCard`s on desktop (8 on `<768px`), pointer parallax, role-synced CTA, floating "Try the demo" pill.
- [ ] **Landing — Scene 2 Converge**: 3D cards spiral and flip into the master TrustPass card while staggered serif copy reveals on the right.
- [ ] **Landing — Scene 3 Flood + Phone**: Organic SVG `feTurbulence` blob flood to `#C9F7DF`, ticking countdown backdrop, graphite `Phone3D` rising with `PassScreen`, header ink auto-inverted to black.
- [ ] **Landing — Scenes 4 & 5**: Cream statement sheet with 5 scrubbed "Made for" rows; `TinyWorld` with `Phone3D` (`VerifyScreen`) overlapping split serif text.
- [ ] **Landing — Scene 6 Quadrix Scanner**: Dark `#0B0B0C` 40px grid, copper `Phone3D` cycling `light -> mono -> dark` CRT themes, scrubbed 180° back flip, amber laser sweep, 9 emerging HUD tiles, `0/9 -> 9/9` Doto counter, `ALL CLEAR` stamp, and interactive `SIMULATE TAMPER` glitch shake.
- [ ] **Landing — Scenes 7–9**: Violet-to-black proof cards, role-synced "Two sides, one pass" tabs, 8 accessible FAQ accordions, final `WALK IN READY.` CTA, and footer.
- [ ] **Auth (`/signin`, `/register`)**: Split layout with 5 floating `DocCard`s and 6-box auto-advancing OTP input with paste support.
- [ ] **Student App (`/student`)**: Frosted glass layout, readiness ring, expandable `layoutId` event card with mismatch alerts, 3-step Web Crypto upload pipeline, call letter requirement parser, suggestion chips + command bar, drag-to-dismiss `PassSheet` with PIN keypad, QR code, live countdown, and revoke.
- [ ] **Organizer Console (`/organizer`)**: Dark HUD `EVENTS` builder + call letter parser, `SCAN` (live camera QR + manual short code/PIN + 6 animated check stamps + AES-GCM decrypted document viewer + tamper simulation + Approve/Flag/Reject), live `CHECK-INS` board, and searchable `AUDIT` log.
- [ ] **Reduced Motion (`prefers-reduced-motion: reduce`)**: Disables scroll pinning, organic flood scaling, idle card drift, and pointer parallax while presenting all content cleanly.
