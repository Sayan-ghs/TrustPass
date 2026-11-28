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

1. **Organizer Registration & Login**
   - Visit `/organizer/register`, fill Name, Email, Invite Code (`ORGANIZER_INVITE_CODE`), Password (min 8 chars).
   - Confirm redirect to `/organizer` and header shows your name.
   - Sign out and sign back in at `/organizer/signin`.
2. **Create Event**
   - On `/organizer` → `EVENTS` tab, enter Event Name, Date, and required documents, then submit.
   - Confirm the event appears in the right-hand list.
3. **Student Registration & Dashboard Name**
   - Visit `/student/register`, enter your real Name, Email, Password.
   - Confirm redirect to `/student` and greeting displays `Good morning/afternoon/evening, <YourFirstName>`.
   - Refresh the page and confirm `/api/auth/me` preserves your name.
4. **Vault Upload & Pass Generation**
   - On `/student`, upload a document in `UploadZone` (`POST /api/vault/docs` returns 201).
   - Open `Generate Pass`, enter a 4–6 digit PIN, and generate (`POST /api/passes` returns 201 with `passId` and 6-digit `shortCode`).
   - Confirm QR code and 6-digit `shortCode` render in `PassSheet`.
5. **Organizer Scan, Decision, Check-ins & Audit**
   - On `/organizer` → `SCAN` tab, enter the 6-digit `shortCode` (and PIN to decrypt), click Verify (`GET /api/verify/:shortCode` returns 200).
   - Click Approve / Flag / Reject (`POST /api/verify/:id/decision` returns 201).
   - Open `CHECK-INS` and `AUDIT` tabs and confirm live entries appear without 404/401/403 errors.

## API Diagnostic Script
Run against local or deployed server:
```bash
API_URL=https://trustpass-1.onrender.com ORGANIZER_INVITE_CODE=TRUSTPASS_ORGANIZER_2025 node scripts/diagnose.mjs
```
