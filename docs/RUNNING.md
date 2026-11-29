# Running TrustPass (Server, Client & Telegram Bot)

## 1. Web Backend & Frontend
```bash
# Backend
cd Server
cp .env.example .env
npm install
npm run dev

# Frontend
cd Client
npm install
npm run dev
```

## 2. Telegram Bot Setup (`Server/bot/`)

### Obtain a Bot Token
1. Open Telegram and message **@BotFather**.
2. Send `/newbot`, choose a display name and username (e.g. `TrustPassBot`).
3. Copy the HTTP API token into `Server/.env`:
   ```env
   BOT_TOKEN=123456:ABC-DEF...
   BOT_USERNAME=TrustPassBot
   ```

### Start the Bot Process
The bot shares `Server/`'s MongoDB connection and reuses the backend controllers/crypto directly in-process:
```bash
cd Server
npm run bot
```

### Account Linking & Flow Test
1. Sign in as a student on the web dashboard, open the account menu (top right), and click **Link Telegram**.
2. Copy the 6-character code (valid for 10 minutes).
3. In Telegram, send `/start` to your bot, then `/link <CODE>`.
4. Send `/event <ROOM_CODE>` (or tap **Join an event**), review your vault readiness checklist, upload any missing documents one by one, choose a 4–6 digit PIN, and receive your PNG QR pass + 6-digit short code.
5. Scan the QR code or enter the short code + PIN on the Organizer's verification desk to confirm end-to-end decryption.
