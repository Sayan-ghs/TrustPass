import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { env } from '../config/env.js';

export const documentTypeSlugs = [
  'aadhaar',
  'pan',
  'marksheet_10',
  'marksheet_12',
  'photo',
  'passport',
  'resume',
  'degree_certificate',
  'admit_card',
  'call_letter',
  'experience_certificate',
  'other'
];

const requiredDocsSchema = z.object({
  requiredDocs: z.array(z.object({
    type: z.enum(documentTypeSlugs),
    mandatory: z.boolean().default(true),
    notes: z.string().max(500).default('')
  }).strict()).max(50)
}).strict();

const fallbackRequiredDocs = [
  { type: 'aadhaar', mandatory: true, notes: 'Government photo ID' },
  { type: 'pan', mandatory: true, notes: 'PAN card' },
  { type: 'marksheet_10', mandatory: true, notes: 'Class 10 marksheet' },
  { type: 'marksheet_12', mandatory: true, notes: 'Class 12 marksheet' },
  { type: 'photo', mandatory: true, notes: 'Recent passport-size photo' }
];

const systemPrompt = [
  'Extract the documents required from the supplied call letter.',
  'Return ONLY a JSON object with this shape: {"requiredDocs":[{"type":"slug","mandatory":true,"notes":"short note"}]}.',
  `Allowed type slugs: ${documentTypeSlugs.join(', ')}.`,
  'Do not include markdown fences or any text outside the JSON object.',
  'Use "other" when a required document does not fit another allowed slug.'
].join(' ');

function parseJsonResponse(text) {
  const withoutFence = text.trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(withoutFence);
  return requiredDocsSchema.parse(parsed);
}

function fallbackResult() {
  return {
    requiredDocs: fallbackRequiredDocs.map((item) => ({ ...item })),
    fallback: true
  };
}

export async function parseCallLetter(buffer, mimeType) {
  if (!env.ANTHROPIC_API_KEY) {
    console.warn('Call-letter parsing is not configured; returning the fallback checklist');
    return fallbackResult();
  }

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const source = {
    type: 'base64',
    media_type: mimeType,
    data: buffer.toString('base64')
  };
  const contentBlock = mimeType === 'application/pdf'
    ? { type: 'document', source }
    : { type: 'image', source };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await client.messages.create({
      model: env.CLAUDE_MODEL,
      max_tokens: 1200,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: 'Identify every required document and whether it is mandatory.' },
          contentBlock
        ]
      }]
    }, { signal: controller.signal });

    const text = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n');
    if (!text) {
      throw new Error('Model returned no text');
    }

    return { ...parseJsonResponse(text), fallback: false };
  } catch (error) {
    const reason = error.name === 'AbortError' ? 'request timed out' : 'request or response validation failed';
    console.warn(`Call-letter parsing ${reason}; returning the fallback checklist`);
    return fallbackResult();
  } finally {
    clearTimeout(timeout);
  }
}
