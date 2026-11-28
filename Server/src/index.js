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
import eventsRoutes from './routes/events.js';
import issuerRoutes from './routes/issuer.js';
import passesRoutes from './routes/passes.js';
import vaultRoutes from './routes/vault.js';
import verifyRoutes from './routes/verify.js';
import { initializeSocket } from './services/socket.js';
import { sendError, sendSuccess } from './utils/apiResponse.js';

const app = express();
const httpServer = http.createServer(app);

const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
// FIX: Explicitly allow the frontend's bearer-token and JSON request headers.
const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
  allowedHeaders: ['Authorization', 'Content-Type']
};
app.use(helmet());
app.use(cors(corsOptions));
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
app.use(notFoundHandler);
app.use(errorHandler);

const io = initializeSocket(httpServer, corsOptions);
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
