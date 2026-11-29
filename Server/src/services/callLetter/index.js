import crypto from 'node:crypto';
import { STANDARD_FALLBACK_CHECKLIST } from '../../config/documentTypes.js';
// FIX: Use Anthropic Claude client wrapper instead of Gemini.
import { extractCallLetter } from '../llm/anthropicClient.js';
import { getCachedCallLetter, setCachedCallLetter } from './cache.js';
import { runOcrFallback, runPdfTextFallback } from './ocrFallback.js';
import { preprocessCallLetter } from './preprocess.js';
import { callLetterExtractionSchema, normalizeEvidenceWords } from './schema.js';
import { validateCallLetterFile } from './validator.js';

function emptyEvent() {
  return {
    name: null,
    organizer: null,
    date: null,
    venue: null,
    reportingTime: null
  };
}

function computeOverallConfidence(source, requiredDocs) {
  // FIX: Update primary AI source identifier from 'gemini' to 'claude'.
  if (source !== 'claude' || !requiredDocs || requiredDocs.length === 0) {
    return 'low';
  }
  if (requiredDocs.some((d) => d.confidence === 'low')) {
    return 'low';
  }
  if (requiredDocs.some((d) => d.confidence === 'medium')) {
    return 'medium';
  }
  return 'high';
}

function buildWarnings({ lowQuality, partiallyUnreadable, requiredDocs, eventDate }) {
  const warnings = [];
  if (lowQuality) {
    warnings.push('Low image resolution detected; please verify extracted items carefully.');
  }
  if (partiallyUnreadable) {
    warnings.push('Parts of the notice were hard to read.');
  }
  if (!requiredDocs || requiredDocs.length === 0) {
    warnings.push('No required documents were found in the notice.');
  }
  if (requiredDocs && requiredDocs.length > 20) {
    warnings.push('More than 20 required documents detected; please review for duplicates.');
  }
  if (eventDate) {
    const parsed = new Date(eventDate);
    if (!Number.isNaN(parsed.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (parsed < today) {
        warnings.push('The extracted event date is in the past.');
      }
    }
  }
  return warnings;
}

// FEATURE: End-to-end call-letter parsing pipeline:
// FIX: validate magic bytes -> LRU SHA-256 cache -> sharp preprocess -> Claude -> Tesseract OCR rules -> standard checklist.
export async function parseCallLetterPipeline(rawBuffer, reportedMimeType) {
  const detectedMime = validateCallLetterFile(rawBuffer, reportedMimeType);
  const fileSha256 = crypto.createHash('sha256').update(rawBuffer).digest('hex');

  const cached = getCachedCallLetter(fileSha256);
  if (cached) {
    return cached;
  }

  const preprocessed = await preprocessCallLetter(rawBuffer, detectedMime);

  let llmFailureReason = null;

  // 1. Primary extraction: Anthropic Claude
  try {
    const rawModelOutput = await extractCallLetter(preprocessed.buffer, preprocessed.mimeType);
    const validated = callLetterExtractionSchema.parse(rawModelOutput);

    const requiredDocs = validated.requiredDocs.map((item) => {
      const evidence = normalizeEvidenceWords(item.evidence);
      // Lower confidence when no verbatim evidence justifies the item
      const confidence = !evidence && item.confidence === 'high' ? 'medium' : item.confidence;
      return {
        type: item.type,
        mandatory: item.mandatory,
        copies: item.copies,
        notes: item.notes,
        evidence,
        confidence
      };
    });

    const result = {
      // FIX: Report 'claude' as the primary AI extraction source.
      source: 'claude',
      fallback: false,
      confidence: computeOverallConfidence('claude', requiredDocs),
      event: validated.event,
      requiredDocs,
      warnings: buildWarnings({
        lowQuality: preprocessed.lowQuality,
        partiallyUnreadable: validated.partiallyUnreadable,
        requiredDocs,
        eventDate: validated.event.date
      })
    };

    setCachedCallLetter(fileSha256, result);
    return result;
  } catch (err) {
    // Never log file contents or extracted text — log only the high-level error code/message
    llmFailureReason = err?.code === 'NO_API_KEY'
      ? 'ANTHROPIC_API_KEY is not configured on the server.'
      : `AI extraction error (${err?.status || err?.code || err?.message || 'unknown'})`;
    console.warn(`Call-letter Claude extraction unavailable (${llmFailureReason}); falling back`);
  }

  // 2. Fallback 1: PDF text extraction (for PDFs) or tesseract.js OCR (for images) + keyword matcher
  try {
    const ocr = detectedMime === 'application/pdf'
      ? await runPdfTextFallback(rawBuffer)
      : await runOcrFallback(preprocessed.buffer);

    if (ocr.requiredDocs.length > 0) {
      const result = {
        source: 'ocr_rules',
        fallback: true,
        confidence: 'low',
        event: ocr.event || emptyEvent(),
        requiredDocs: ocr.requiredDocs,
        warnings: buildWarnings({
          lowQuality: preprocessed.lowQuality,
          partiallyUnreadable: ocr.textLength < 40,
          requiredDocs: ocr.requiredDocs,
          eventDate: ocr.event?.date || null
        })
      };
      setCachedCallLetter(fileSha256, result);
      return result;
    }
  } catch (ocrErr) {
    console.warn(`Call-letter OCR/PDF fallback failed (${ocrErr?.message || 'error'})`);
  }

  // 3. Fallback 2: Standard checklist
  const fallbackDocs = STANDARD_FALLBACK_CHECKLIST.map((item) => ({ ...item }));
  const fallbackResult = {
    source: 'fallback',
    fallback: true,
    confidence: 'low',
    event: emptyEvent(),
    requiredDocs: fallbackDocs,
    warnings: [
      'Could not extract requirements automatically; loaded standard checklist.',
      ...(llmFailureReason ? [llmFailureReason] : []),
      ...buildWarnings({
        lowQuality: preprocessed.lowQuality,
        partiallyUnreadable: false,
        requiredDocs: fallbackDocs,
        eventDate: null
      })
    ]
  };

  setCachedCallLetter(fileSha256, fallbackResult);
  return fallbackResult;
}
