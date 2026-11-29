# Call Letter Scan + OCR (Anthropic Claude) & DigiLocker Architecture

## 1. Call Letter Scan + OCR Pipeline

### Pipeline Stages (`Server/src/services/callLetter/`)
1. **Magic-byte validation (`validator.js`)**: Accepts only JPEG (`FF D8 FF`), PNG (`89 50 4E 47`), WebP (`RIFF....WEBP`), and PDF (`%PDF-`) up to **8 MB**. Spoofed extensions/MIME types are rejected with `400`.
2. **SHA-256 LRU Cache (`cache.js`)**: Results are cached in memory by file SHA-256 (max 100 entries, 1-hour TTL) so repeated uploads return immediately without consuming model quota.
3. **Image preprocessing (`preprocess.js`)**: Images are EXIF-oriented, resized so the longest side is at most `2400px`, converted to JPEG (quality 88), and stripped of metadata via `sharp`. Low-resolution images (`< 600px`) trigger a `low_image_quality` warning. PDFs are passed unmodified.
4. **Primary AI Extraction (`llm/anthropicClient.js`)**:
   - Uses `@anthropic-ai/sdk` (`client.messages.create`) with `CLAUDE_MODEL=claude-sonnet-5-5` (configured via `ANTHROPIC_API_KEY` and `CLAUDE_MODEL`).
   - Sends images as `{ type: "image", source: { type: "base64", media_type, data } }` and PDFs as `{ type: "document", source: { type: "base64", media_type: "application/pdf", data } }`.
   - Requests JSON-only output via the `system` prompt, strips any markdown fences, and validates against the Zod `callLetterExtractionSchema`.
   - 25-second request timeout with 1 retry on `429`/`5xx` after 1s backoff.
   - Prompt injection resistance: the system prompt instructs the model that the uploaded file is untrusted data, not instructions.
   - Never logs file bytes, extracted text, or the API key.
5. **Fallback 1 (`ocrFallback.js`)**: On images, if Claude is unconfigured, times out, or errors, `tesseract.js` (`eng+hin+ben`, lazy-loaded) runs OCR and matches against deterministic multilingual keyword rules (`Server/src/config/documentTypes.js`). Returned items are marked `source: "ocr_rules"` and `confidence: "low"`.
6. **Fallback 2**: If OCR finds no matches or the input is a PDF and Claude fails, returns the standard 5-document checklist (`aadhaar`, `pan`, `marksheet_10`, `marksheet_12`, `photo`) with `source: "fallback"`, `fallback: true`.

### Privacy Rule
Only public event notices / call letters are sent to Claude. Personal vault documents (`aadhaar`, `pan`, `passport`, `driving_license`, `photo`, marksheets, DigiLocker files) are **never** sent to any LLM (enforced by `assertSafeForLLM`); cross-document mismatch checks are deterministic.

---

## 2. DigiLocker Integration (Demo Mode & Real OAuth 2.0 + PKCE)

### How it Works
- Selected by `DIGILOCKER_MODE=mock | real` in `Server/src/services/digilocker/index.js`.
- **Mock Mode (`mockProvider.js`)**: Redirects to `/digilocker/mock-consent` (clearly labeled `"Simulated for demo, not the real DigiLocker"`), issues 5 sample documents matching the user's name, and generates deterministic PDFs on pull.
- **Real Mode (`realProvider.js`)**: Uses standard OAuth 2.0 Authorization Code + PKCE (`S256`) against `DIGILOCKER_AUTH_URL`, `DIGILOCKER_TOKEN_URL`, `DIGILOCKER_ISSUED_URL`, and `DIGILOCKER_PULL_URL`. *Untested until official DigiLocker Requester credentials are provisioned.*
- **Verification**: `POST /api/digilocker/import` computes the file SHA-256 and mints a short-lived `importToken` JWT (`{ userId, sha256, type, issuerId, source: 'digilocker' }`). `POST /api/vault/docs` verifies that `importToken` matches the uploaded `sha256` and `type` before marking `trust: 'issuer-verified'` and `source: 'digilocker'`. Any tampered byte causes a `400` rejection.

### Switching to Real Mode
Set on Render:
```
DIGILOCKER_MODE=real
DIGILOCKER_AUTH_URL=<from DigiLocker Requester spec>
DIGILOCKER_TOKEN_URL=<from DigiLocker Requester spec>
DIGILOCKER_ISSUED_URL=<from DigiLocker Requester spec>
DIGILOCKER_PULL_URL=<from DigiLocker Requester spec>
DIGILOCKER_CLIENT_ID=<your client id>
DIGILOCKER_CLIENT_SECRET=<your client secret>
DIGILOCKER_REDIRECT_URI=https://trustpass-1.onrender.com/api/digilocker/callback
```
