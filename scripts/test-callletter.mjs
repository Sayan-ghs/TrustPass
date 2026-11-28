#!/usr/bin/env node
/**
 * Runs the Call Letter Scan + OCR pipeline on synthetic samples in samples/.
 * Usage: node scripts/test-callletter.mjs
 */
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

process.env.MONGODB_URI ||= 'mongodb://localhost:27017/TrustPass';
process.env.JWT_SECRET ||= 'test-jwt-secret-at-least-32-characters-long';

const { parseCallLetterPipeline } = await import('../Server/src/services/callLetter/index.js');

const require = createRequire(new URL('../Server/package.json', import.meta.url));
const sharp = require('sharp');

const SAMPLES_DIR = path.resolve(process.cwd(), 'samples');

function buildSamplePdf() {
  const stream = [
    'BT',
    '/F1 12 Tf',
    '50 740 Td',
    '(TrustPass Campus Placement Drive 2027) Tj',
    '0 -20 Td (Bring Aadhaar Card, PAN Card, Class 10 Marksheet, and 2 Passport Photos.) Tj',
    'ET'
  ].join('\n');
  return Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`,
    'utf8'
  );
}

async function makeSvgImage(lines, { width = 1000, height = 600, rotate = 0 } = {}) {
  const tspans = lines
    .map((line, i) => `<text x="40" y="${70 + i * 44}" font-size="26" font-family="Arial, sans-serif" fill="#111">${line}</text>`)
    .join('');
  const svg = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#ffffff"/>${tspans}</svg>`
  );
  let pipeline = sharp(svg);
  if (rotate) pipeline = pipeline.rotate(rotate);
  return pipeline.jpeg({ quality: 85 }).toBuffer();
}

async function ensureSamples() {
  await fs.mkdir(SAMPLES_DIR, { recursive: true });
  const files = [
    { name: 'clean-notice.pdf', mime: 'application/pdf', data: buildSamplePdf() },
    {
      name: 'rotated-photo.jpg',
      mime: 'image/jpeg',
      data: await makeSvgImage(['Campus Verification Notice', 'Mandatory: Aadhaar Card, PAN Card, Passport Photo'], { rotate: 90 })
    },
    {
      name: 'low-res-photo.jpg',
      mime: 'image/jpeg',
      data: await makeSvgImage(['Admit Card and Class 12 Marksheet'], { width: 420, height: 260 })
    },
    {
      name: 'hindi-notice.jpg',
      mime: 'image/jpeg',
      data: await makeSvgImage(['भर्ती सूचना 2027', 'आधार कार्ड और पैन कार्ड अनिवार्य'])
    }
  ];

  for (const f of files) {
    await fs.writeFile(path.join(SAMPLES_DIR, f.name), f.data);
  }
  return files;
}

async function main() {
  const samples = await ensureSamples();
  for (const sample of samples) {
    const t0 = performance.now();
    const res = await parseCallLetterPipeline(sample.data, sample.mime);
    const ms = Math.round(performance.now() - t0);
    console.log(`\n=== ${sample.name} (${ms} ms) ===`);
    console.log(JSON.stringify({
      source: res.source,
      fallback: res.fallback,
      event: res.event,
      docsCount: res.requiredDocs.length,
      docTypes: res.requiredDocs.map((d) => `${d.type}(${d.confidence})`),
      warnings: res.warnings
    }, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
