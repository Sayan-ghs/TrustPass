import Anthropic from '@anthropic-ai/sdk';
import { env } from '../../config/env.js';
import { CALL_LETTER_SYSTEM_PROMPT } from '../callLetter/prompt.js';

// FIX: Migrate call-letter LLM extraction from Gemini to Anthropic Claude.
const REQUEST_TIMEOUT_MS = 25_000;
// FIX: Use 4096 max_tokens so dense multi-page call-up notices never truncate mid-JSON.
const MAX_TOKENS = 4096;

const FORBIDDEN_LLM_DOC_TYPES = new Set([
  'aadhaar',
  'pan',
  'passport',
  'driving_license',
  'photo'
]);

const CLAUDE_JSON_INSTRUCTIONS = [
  'Return ONLY a JSON object, no markdown fences, no text outside the JSON.',
  'Keep each item "notes" concise (under 15 words) so the full JSON stays compact.',
  'Use this exact JSON shape:',
  '{"event":{"name":string|null,"organizer":string|null,"date":"YYYY-MM-DD"|null,"venue":string|null,"reportingTime":string|null},"requiredDocs":[{"type":string,"mandatory":boolean,"copies":number|null,"notes":string,"evidence":string,"confidence":"high"|"medium"|"low"}],"partiallyUnreadable":boolean}'
].join('\n');

// FIX: Reaffirm privacy rule — personal identity documents must never be sent to any LLM.
export function assertSafeForLLM(docType = 'call_letter') {
  if (FORBIDDEN_LLM_DOC_TYPES.has(docType)) {
    const err = new Error(`Privacy guard: "${docType}" documents must never be sent to an LLM`);
    err.status = 403;
    throw err;
  }
}

function isRetryableError(error) {
  const status = error?.status ?? error?.httpStatusCode ?? error?.code;
  if (typeof status === 'number' && (status === 429 || status >= 500)) return true;
  const msg = String(error?.message || '').toLowerCase();
  return msg.includes('429') || msg.includes('503') || msg.includes('500') || msg.includes('rate limit') || msg.includes('overloaded');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonResponse(text) {
  const withoutFence = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(withoutFence);
}

function buildContentBlock(mimeType, base64Data) {
  if (mimeType === 'application/pdf') {
    return {
      type: 'document',
      source: {
        type: 'base64',
        media_type: 'application/pdf',
        data: base64Data
      }
    };
  }
  return {
    type: 'image',
    source: {
      type: 'base64',
      media_type: mimeType,
      data: base64Data
    }
  };
}

// FIX: Anthropic Claude wrapper for multimodal call-letter extraction.
// Never logs file bytes, extracted text, or the API key.
export async function extractCallLetter(buffer, mimeType, docType = 'call_letter') {
  assertSafeForLLM(docType);

  if (!env.ANTHROPIC_API_KEY) {
    const err = new Error('ANTHROPIC_API_KEY is not configured');
    err.code = 'NO_API_KEY';
    throw err;
  }

  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: 0
  });
  const base64Data = buffer.toString('base64');
  const contentBlock = buildContentBlock(mimeType, base64Data);
  const systemPrompt = `${CALL_LETTER_SYSTEM_PROMPT}\n${CLAUDE_JSON_INSTRUCTIONS}`;

  const runModel = async (modelName) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Claude request timed out')), REQUEST_TIMEOUT_MS);
    try {
      return await client.messages.create(
        {
          model: modelName,
          max_tokens: MAX_TOKENS,
          system: systemPrompt,
          messages: [
            {
              role: 'user',
              content: [
                contentBlock,
                {
                  type: 'text',
                  text: 'Extract the event details and required documents from this notice.'
                }
              ]
            }
          ]
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timer);
    }
  };

  const candidateModels = [
    env.CLAUDE_MODEL,
    'claude-sonnet-4-5',
    'claude-sonnet-4-20250514',
    'claude-3-5-sonnet-20241022'
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let response;
  let lastErr;
  const startedAt = Date.now();

  for (const modelName of candidateModels) {
    try {
      response = await runModel(modelName);
      console.info(`[call-letter] stage=claude model=${modelName} durationMs=${Date.now() - startedAt}`);
      break;
    } catch (err) {
      lastErr = err;
      const status = err?.status ?? err?.httpStatusCode;
      const msg = String(err?.message || '').toLowerCase();

      if (status === 404 || msg.includes('not_found_error') || msg.includes('not found')) {
        continue;
      }

      if (isRetryableError(err)) {
        await sleep(1000);
        try {
          response = await runModel(modelName);
          console.info(`[call-letter] stage=claude_retry model=${modelName} durationMs=${Date.now() - startedAt}`);
          break;
        } catch (retryErr) {
          lastErr = retryErr;
          throw retryErr;
        }
      }

      throw err;
    }
  }

  if (!response) {
    throw lastErr || new Error('No Claude model succeeded');
  }

  const text = (response.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!text) {
    throw new Error('Claude returned an empty response');
  }

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Claude response was truncated at max_tokens');
  }

  return parseJsonResponse(text);
}
