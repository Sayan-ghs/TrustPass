import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // FIX: Set the requested backend default port to 8000.
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  MONGODB_URI: z.string().min(1, 'mongodb://localhost:27017/TrustPass'),
  JWT_SECRET: z.string().min(32, '39e5b23e3fe6bdbc6ab37e4c865f5a4c94b5c35663d9899c664d1057a41407dd'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  // FIX: Match the Vite development server's configured localhost origin.
  CLIENT_ORIGIN: z.string().default('http://localhost:3000'),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  CLAUDE_MODEL: z.string().default('claude-sonnet-5-5'),
  // FEATURE: Gemini 4 Hydrogen for Call Letter Scan + OCR
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-4-hydrogen'),
  GEMINI_REASONING_LEVEL: z.enum(['low', 'medium', 'high']).default('low'),
  // FEATURE: DigiLocker (mock demo mode or real OAuth2 + PKCE)
  DIGILOCKER_MODE: z.enum(['mock', 'real']).default('mock'),
  DIGILOCKER_AUTH_URL: z.string().optional().default(''),
  DIGILOCKER_TOKEN_URL: z.string().optional().default(''),
  DIGILOCKER_ISSUED_URL: z.string().optional().default(''),
  DIGILOCKER_PULL_URL: z.string().optional().default(''),
  DIGILOCKER_CLIENT_ID: z.string().optional().default(''),
  DIGILOCKER_CLIENT_SECRET: z.string().optional().default(''),
  DIGILOCKER_REDIRECT_URI: z.string().optional().default(''),
  ISSUER_PRIVATE_KEY_PEM: z.string().optional().default(''),
  ISSUER_PUBLIC_KEY_PEM: z.string().optional().default(''),
  MOCK_OTP: z.string().min(1).default('123456'),
  DEMO_MODE: z.enum(['true', 'false']).default('false'),
  // FIX: Organizer self-registration requires this invite code to prevent public sign-up.
  ORGANIZER_INVITE_CODE: z.string().min(1).default('TRUSTPASS_ORGANIZER_2025'),
  // FIX: Telegram bot token and username for Server/bot/
  BOT_TOKEN: z.string().optional().default(''),
  BOT_USERNAME: z.string().optional().default('TrustPassBot')
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map(({ path, message }) => `${path.join('.')}: ${message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = parsedEnv.data;
