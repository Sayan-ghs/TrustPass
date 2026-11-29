# TrustPass Running & Verification Guide

## Required Environment Variables

### Server (Render)
- `MONGODB_URI` — MongoDB connection string
- `JWT_SECRET` — minimum 32-character secret for signing JWTs
- `JWT_EXPIRES_IN` — e.g. `7d`
- `CLIENT_ORIGIN` — comma-separated allowed frontend origins (e.g. `https://your-app.vercel.app,http://localhost:3000`)
- `ORGANIZER_INVITE_CODE` — invite code required for `POST /api/auth/organizer/register` (default: `TRUSTPASS_ORGANIZER_2025`)
- `ANTHROPIC_API_KEY` — optional, for call-letter parsing
- `NODE_ENV=production`

### Client (Vercel)
- `VITE_API_URL=https://trustpass-1.onrender.com`
- `VITE_USE_MOCK=false`

---

## Manual Test Checklist

1. **Header Behavior**
   - Logged out: header displays only **Sign in** and **Register** (no Student/Organizer toggle).
   - Logged in: header displays your initials avatar + name with an account menu (**Profile**, **Open vault / Open console**, **Switch account**, **Sign out**).
2. **Organizer Registration, Login & Event Room ID**
   - Visit `/organizer/register`, fill Name, Email, Invite Code (`ORGANIZER_INVITE_CODE`), Password (min 8 chars).
   - On `/organizer` → `EVENTS` tab, create an event and confirm the generated **Room ID** banner and **ROOM XXXXXX** badge appear and can be copied.
3. **Student Registration, Onboarding & Verification Badge**
   - Visit `/student/register`, enter your Name, Email, Password.
   - On first arrival at `/student`, confirm the **"Complete your identity verification"** modal appears once. Clicking **Maybe later** dismisses it permanently across reloads; clicking **Connect with DigiLocker** imports verified documents and flips the badge to **Verified** (mint).
4. **Join Event by Room ID & Generate QR Pass**
   - On `/student`, enter the organizer's Room ID in **Join an event**, click **Find** → **Join**.
   - Confirm the checklist separates **Already in your vault** (tagged **Government verified** or **Self declared**) from **You still need to add**, without asking to reconnect DigiLocker.
   - Upload any missing docs, open **My Passes**, enter a 4–6 digit PIN, and generate the QR pass.
5. **Organizer Scan, Trust Tags, Decision & Audit**
   - On `/organizer` → `SCAN` tab, enter the 6-digit `shortCode` and the **Candidate PIN** set by the student, click Verify.
   - Confirm each committed document is tagged **Government verified** or **Self declared**.
   - Click **Request** on a document row → verify the student sees a live bell notification, clicks **Grant**, and the organizer's row switches to **Granted — View** without refreshing.
   - Check the review acknowledgement if any doc is self-declared, then click **Approve** → verify the student receives the congratulations notification and sees the event as `approved` under **Your events** history.
6. **Personal Vault (`/vault`) & Document Card Templates**
   - Click your avatar → **Open vault** to open `/vault` and confirm all uploaded and DigiLocker-imported documents render with their type-specific card templates (Aadhaar, PAN, Marksheet, Photo, Generic) and delete support.

## API Diagnostic Script
Run against local or deployed server:
```bash
API_URL=https://trustpass-1.onrender.com ORGANIZER_INVITE_CODE=TRUSTPASS_ORGANIZER_2025 node scripts/diagnose.mjs
```
