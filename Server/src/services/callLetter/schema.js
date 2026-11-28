import { z } from 'zod';
import { DOCUMENT_TYPE_SLUGS } from '../../config/documentTypes.js';

// FEATURE: Zod schema validating Gemini 4 Hydrogen structured JSON output.
export const callLetterExtractionSchema = z.object({
  event: z.object({
    name: z.string().trim().max(240).nullable().default(null),
    organizer: z.string().trim().max(240).nullable().default(null),
    date: z.string().trim().max(64).nullable().default(null),
    venue: z.string().trim().max(300).nullable().default(null),
    reportingTime: z.string().trim().max(100).nullable().default(null)
  }),
  requiredDocs: z.array(
    z.object({
      type: z.enum(DOCUMENT_TYPE_SLUGS),
      mandatory: z.boolean().default(true),
      copies: z.number().int().min(1).max(99).nullable().default(null),
      notes: z.string().trim().max(500).default(''),
      evidence: z.string().trim().max(200).default(''),
      confidence: z.enum(['high', 'medium', 'low']).default('medium')
    })
  ).max(50),
  partiallyUnreadable: z.boolean().default(false)
});

export function normalizeEvidenceWords(evidence) {
  if (!evidence) return '';
  return evidence.trim().split(/\s+/).slice(0, 12).join(' ');
}
