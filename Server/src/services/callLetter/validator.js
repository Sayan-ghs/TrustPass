// FEATURE: Magic-byte file validator for call-letter uploads (max 8 MB).

export const MAX_CALL_LETTER_BYTES = 8 * 1024 * 1024;
export const ALLOWED_CALL_LETTER_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
]);

export function detectMimeFromMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  // PDF: "%PDF-"
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  return null;
}

export function validateCallLetterFile(buffer, reportedMimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const err = new Error('Uploaded file is empty');
    err.status = 400;
    throw err;
  }

  if (buffer.length > MAX_CALL_LETTER_BYTES) {
    const err = new Error('File exceeds the 8 MB size limit');
    err.status = 400;
    throw err;
  }

  if (reportedMimeType && !ALLOWED_CALL_LETTER_MIMES.has(reportedMimeType)) {
    const err = new Error('Unsupported file type. Upload JPEG, PNG, WebP, or PDF');
    err.status = 400;
    throw err;
  }

  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || !ALLOWED_CALL_LETTER_MIMES.has(detectedMime)) {
    const err = new Error('File contents do not match a supported JPEG, PNG, WebP, or PDF file');
    err.status = 400;
    throw err;
  }

  return detectedMime;
}
