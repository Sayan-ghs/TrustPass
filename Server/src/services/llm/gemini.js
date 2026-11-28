import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import {
  CALL_LETTER_RESPONSE_SCHEMA,
  CALL_LETTER_SYSTEM_PROMPT
} from '../callLetter/prompt.js';

const REQUEST_TIMEOUT_MS = 25_000;

function isRetryableError(error) {
  const status = error?.status ?? error?.httpStatusCode ?? error?.code;
  if (typeof status === 'number' && (status === 429 || status >= 500)) return true;
  const msg = String(error?.message || '').toLowerCase();
  return msg.includes('429') || msg.includes('503') || msg.includes('500') || msg.includes('rate limit');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithTimeout(fn, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Gemini request timed out')), timeoutMs);
  try {
    return await Promise.race([
      fn(controller.signal),
      new Promise((_, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(controller.signal.reason || new Error('Gemini request timed out'));
        }, { once: true });
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// FEATURE: Gemini 4 Hydrogen wrapper for multimodal call-letter extraction.
// Never logs file contents or extracted text.
export async function extractCallLetter(buffer, mimeType) {
  if (!env.GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'NO_API_KEY';
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const base64Data = buffer.toString('base64');

  const execute = () =>
    callWithTimeout(
      () =>
        ai.models.generateContent({
          model: env.GEMINI_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: 'Extract the event details and required documents from this notice.'
                },
                {
                  inlineData: {
                    mimeType,
                    data: base64Data
                  }
                }
              ]
            }
          ],
          config: {
            systemInstruction: CALL_LETTER_SYSTEM_PROMPT,
            thinkingConfig: {
              thinkingLevel: env.GEMINI_REASONING_LEVEL
            },
            responseMimeType: 'application/json',
            responseSchema: CALL_LETTER_RESPONSE_SCHEMA
          }
        }),
      REQUEST_TIMEOUT_MS
    );

  let response;
  try {
    response = await execute();
  } catch (firstErr) {
    if (!isRetryableError(firstErr)) {
      throw firstErr;
    }
    await sleep(1000);
    response = await execute();
  }

  const text = response?.text;
  if (!text) {
    throw new Error('Gemini returned an empty response');
  }
  return JSON.parse(text);
}
