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

  const runModel = (modelName, includeThinking) =>
    callWithTimeout(
      () =>
        ai.models.generateContent({
          model: modelName,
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
            ...(includeThinking
              ? { thinkingConfig: { thinkingLevel: env.GEMINI_REASONING_LEVEL } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema: CALL_LETTER_RESPONSE_SCHEMA
          }
        }),
      REQUEST_TIMEOUT_MS
    );

  let response;
  const startedAt = Date.now();
  // Try configured model first (with thinkingConfig), then fall back through standard
  // Gemini multimodal models if the API key/endpoint returns 404 for a model name.
  const candidateModels = [
    env.GEMINI_MODEL,
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash'
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastErr;
  for (let i = 0; i < candidateModels.length; i++) {
    const modelName = candidateModels[i];
    const useThinking = i === 0;
    try {
      response = await runModel(modelName, useThinking);
      console.info(`[call-letter] stage=gemini model=${modelName} durationMs=${Date.now() - startedAt}`);
      break;
    } catch (err) {
      lastErr = err;
      const status = err?.status ?? err?.httpStatusCode;
      const msg = String(err?.message || '').toLowerCase();

      if (useThinking && status === 400 && msg.includes('thinking')) {
        response = await runModel(modelName, false);
        console.info(`[call-letter] stage=gemini_no_thinking model=${modelName} durationMs=${Date.now() - startedAt}`);
        break;
      }
      if (status === 404 || msg.includes('not found') || msg.includes('not supported')) {
        continue;
      }
      if (isRetryableError(err)) {
        await sleep(1000);
        response = await runModel(modelName, useThinking);
        console.info(`[call-letter] stage=gemini_retry model=${modelName} durationMs=${Date.now() - startedAt}`);
        break;
      }
      throw err;
    }
  }

  if (!response) {
    throw lastErr || new Error('No Gemini model succeeded');
  }

  const text = response?.text;
  if (!text) {
    throw new Error('Gemini returned an empty response');
  }
  return JSON.parse(text);
}
