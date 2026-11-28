import { env } from '../../config/env.js';
import { mockProvider } from './mockProvider.js';
import { realProvider } from './realProvider.js';

// FEATURE: Provider factory switched strictly by DIGILOCKER_MODE ('mock' | 'real').
export function getProvider() {
  return env.DIGILOCKER_MODE === 'real' ? realProvider : mockProvider;
}
