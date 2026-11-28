import assert from 'node:assert/strict';
import test from 'node:test';
import { matchKeywordsToDocs } from '../src/services/callLetter/ocrFallback.js';
import { callLetterExtractionSchema } from '../src/services/callLetter/schema.js';
import {
  detectMimeFromMagicBytes,
  validateCallLetterFile
} from '../src/services/callLetter/validator.js';

test('validator accepts JPEG, PNG, WebP, and PDF magic bytes', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');

  assert.equal(detectMimeFromMagicBytes(jpeg), 'image/jpeg');
  assert.equal(detectMimeFromMagicBytes(png), 'image/png');
  assert.equal(detectMimeFromMagicBytes(webp), 'image/webp');
  assert.equal(detectMimeFromMagicBytes(pdf), 'application/pdf');
  assert.equal(validateCallLetterFile(pdf, 'application/pdf'), 'application/pdf');
});

test('validator rejects spoofed or unsupported files with 400', () => {
  const fakePdf = Buffer.from('NOT_A_PDF_AT_ALL_12345');
  assert.throws(
    () => validateCallLetterFile(fakePdf, 'application/pdf'),
    (err) => err.status === 400
  );

  const empty = Buffer.alloc(0);
  assert.throws(
    () => validateCallLetterFile(empty, 'image/jpeg'),
    (err) => err.status === 400
  );
});

test('multilingual keyword matcher detects English, Hindi, and Bengali documents', () => {
  const mixedText = [
    'Bring Aadhaar Card, PAN Card, and Class 10 Marksheet.',
    'पासपोर्ट फोटो और ड्राइविंग लाइसेंस साथ लाएं।',
    'মাধ্যমিক এবং আধার কার্ড আবশ্যক।'
  ].join('\n');

  const docs = matchKeywordsToDocs(mixedText);
  const slugs = new Set(docs.map((d) => d.type));

  assert.ok(slugs.has('aadhaar'));
  assert.ok(slugs.has('pan'));
  assert.ok(slugs.has('marksheet_10'));
  assert.ok(slugs.has('photo'));
  assert.ok(slugs.has('driving_license'));
  assert.ok(docs.every((d) => d.confidence === 'low'));
});

test('zod schema validates structured Gemini extraction and rejects invalid slugs', () => {
  const valid = callLetterExtractionSchema.parse({
    event: {
      name: 'Campus Drive 2027',
      organizer: 'NIT Placement Cell',
      date: '2027-02-10',
      venue: 'Main Auditorium',
      reportingTime: '09:00 AM'
    },
    requiredDocs: [
      {
        type: 'aadhaar',
        mandatory: true,
        copies: 2,
        notes: 'Original + 2 copies',
        evidence: 'Bring Aadhaar card original and two copies',
        confidence: 'high'
      }
    ],
    partiallyUnreadable: false
  });
  assert.equal(valid.requiredDocs[0].type, 'aadhaar');

  assert.throws(() =>
    callLetterExtractionSchema.parse({
      event: { name: null, organizer: null, date: null, venue: null, reportingTime: null },
      requiredDocs: [
        {
          type: 'not_a_real_slug',
          mandatory: true,
          copies: null,
          notes: '',
          evidence: '',
          confidence: 'low'
        }
      ],
      partiallyUnreadable: false
    })
  );
});
