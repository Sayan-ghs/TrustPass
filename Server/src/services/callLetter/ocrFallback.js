import { MULTILINGUAL_KEYWORDS } from '../../config/documentTypes.js';

// FEATURE: Lazy-loaded tesseract.js OCR + deterministic multilingual keyword matcher.

let tesseractModulePromise = null;

async function getTesseract() {
  if (!tesseractModulePromise) {
    tesseractModulePromise = import('tesseract.js');
  }
  return tesseractModulePromise;
}

let pdfParsePromise = null;
async function getPdfParse() {
  if (!pdfParsePromise) {
    pdfParsePromise = import('pdf-parse').then((m) => m.PDFParse || m.default?.PDFParse || m.default);
  }
  return pdfParsePromise;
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

export function extractEventFromText(text) {
  if (!text || typeof text !== 'string') {
    return { name: null, organizer: null, date: null, venue: null, reportingTime: null };
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const name = lines.find((l) => l.length > 8 && !/^page\s*\d+/i.test(l))?.slice(0, 140) || null;
  const timeMatch = text.match(/\b(\d{4}\s*H|\d{1,2}:\d{2}\s*(?:AM|PM))\b/i);
  const dateMatch = text.match(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4}-\d{2}-\d{2})\b/i);
  let isoDate = null;
  if (dateMatch) {
    const parsed = new Date(dateMatch[1]);
    if (!Number.isNaN(parsed.getTime())) isoDate = parsed.toISOString().slice(0, 10);
  }
  return {
    name,
    organizer: null,
    date: isoDate,
    venue: null,
    reportingTime: timeMatch ? timeMatch[1] : null
  };
}

export async function runPdfTextFallback(pdfBuffer) {
  const PDFParseClass = await getPdfParse();
  const parser = new PDFParseClass({ data: new Uint8Array(pdfBuffer) });
  let text = '';
  try {
    const parsed = await parser.getText();
    text = parsed?.text || '';
  } finally {
    if (typeof parser.destroy === 'function') {
      await parser.destroy().catch(() => {});
    }
  }
  const requiredDocs = matchKeywordsToDocs(text);
  const event = extractEventFromText(text);
  return {
    textLength: text.trim().length,
    requiredDocs,
    event
  };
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
