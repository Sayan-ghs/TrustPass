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
  ISSUER_PRIVATE_KEY_PEM: z.string().optional().default(''),
  ISSUER_PUBLIC_KEY_PEM: z.string().optional().default(''),
  MOCK_OTP: z.string().min(1).default('123456'),
  DEMO_MODE: z.enum(['true', 'false']).default('false'),
  // FIX: Organizer self-registration requires this invite code to prevent public sign-up.
  ORGANIZER_INVITE_CODE: z.string().min(1).default('TRUSTPASS_ORGANIZER_2025')
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map(({ path, message }) => `${path.join('.')}: ${message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = parsedEnv.data;
