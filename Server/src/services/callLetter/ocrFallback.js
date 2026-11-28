import { MULTILINGUAL_KEYWORDS } from '../../config/documentTypes.js';

// FEATURE: Lazy-loaded tesseract.js OCR + deterministic multilingual keyword matcher.

let tesseractModulePromise = null;

async function getTesseract() {
  if (!tesseractModulePromise) {
    tesseractModulePromise = import('tesseract.js');
  }
  return tesseractModulePromise;
}

function extractEvidenceSnippet(text, keyword) {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(keyword.toLowerCase());
  if (idx === -1) return '';
  const start = Math.max(0, idx - 24);
  const end = Math.min(text.length, idx + keyword.length + 40);
  const slice = text.slice(start, end).replace(/\s+/g, ' ').trim();
  const words = slice.split(' ').slice(0, 12);
  return words.join(' ');
}

export function matchKeywordsToDocs(text) {
  if (!text || typeof text !== 'string') return [];
  const lower = text.toLowerCase();
  const matched = [];

  for (const [slug, keywords] of Object.entries(MULTILINGUAL_KEYWORDS)) {
    for (const kw of keywords) {
      if (lower.includes(kw.toLowerCase())) {
        matched.push({
          type: slug,
          mandatory: true,
          copies: null,
          notes: 'Detected via OCR keyword match',
          evidence: extractEvidenceSnippet(text, kw),
          confidence: 'low'
        });
        break;
      }
    }
  }

  return matched;
}

export async function runOcrFallback(imageBuffer) {
  const tesseract = await getTesseract();
  const recognize = tesseract.recognize || tesseract.default?.recognize;
  if (!recognize) {
    throw new Error('tesseract.js recognize() unavailable');
  }

  const { data } = await recognize(imageBuffer, 'eng+hin+ben');
  const text = data?.text || '';
  const requiredDocs = matchKeywordsToDocs(text);

  return {
    textLength: text.trim().length,
    requiredDocs
  };
}
