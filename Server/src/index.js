import http from 'node:http';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { connectToDatabase } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import auditRoutes from './routes/audit.js'; // FIX: Added missing /api/audit route
import digilockerRoutes from './routes/digilocker.js'; // FEATURE: DigiLocker OAuth2 + PKCE routes
import usersRoutes from './routes/users.js'; // FEATURE: User verification status & onboarding routes
import studentsRoutes from './routes/students.js'; // FEATURE: Student access-request queue, notifications & history
import eventsRoutes from './routes/events.js';
import issuerRoutes from './routes/issuer.js';
import passesRoutes from './routes/passes.js';
import vaultRoutes from './routes/vault.js';
import verifyRoutes from './routes/verify.js';
import { initializeSocket } from './services/socket.js';
import { sendError, sendSuccess } from './utils/apiResponse.js';

const app = express();
app.set('trust proxy', 1); // FIX: Render sits behind a proxy; needed for correct client IPs and rate limits
const httpServer = http.createServer(app);

const allowed = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);

const corsOptions = {
  origin(origin, cb) {
    // allow tools like curl/Postman (no origin) and the listed frontends
    if (!origin || allowed.includes(origin)) return cb(null, true);
    cb(null, false); // FIX: reject quietly instead of throwing, so it doesn't become a 500
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(helmet());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many requests, please try again later', 429)
}));

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many authentication attempts, please try again later', 429)
});

app.get('/health', (req, res) => {
  // FIX: Use the shared response envelope for the health endpoint.
  return sendSuccess(res, { status: 'ok' });
});
app.use('/api/auth', authRateLimit, authRoutes);
app.use('/api/vault', vaultRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/issuer', issuerRoutes);
app.use('/api/passes', passesRoutes);
app.use('/api/verify', verifyRoutes);
app.use('/api/audit', auditRoutes); // FIX: Mount the new audit route so GET /api/audit returns data instead of 404
app.use('/api/digilocker', digilockerRoutes); // FEATURE: DigiLocker routes
app.use('/api/users', usersRoutes); // FEATURE: User verification & onboarding routes
app.use('/api/students', studentsRoutes); // FEATURE: Student access-request queue, notifications & history
app.use(notFoundHandler);
app.use(errorHandler);

const io = initializeSocket(httpServer, corsOptions);
// const io = new Server(server, { cors: { origin: allowed, credentials: true } });
app.set('io', io);

async function startServer() {
  await connectToDatabase();
  httpServer.listen(env.PORT, () => {
    console.info(`TrustPass API listening on port ${env.PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start TrustPass API:', error);
  process.exitCode = 1;
});

export { app, httpServer, io };
