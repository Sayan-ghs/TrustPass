import {
  ALLOWED_CALL_LETTER_MIMES,
  detectMimeFromMagicBytes,
  MAX_CALL_LETTER_BYTES
} from '../../src/services/callLetter/validator.js';
import Document from '../../src/models/Document.js';
import { addDocumentSchema } from '../../src/controllers/vaultController.js';
import { getDocLabel, saveVaultDocument } from './backendAdapter.js';
import { buildMerkle, encryptAesGcm, generatePassKey, sha256Hex } from './cryptoCompat.js';

/**
 * Download a Telegram attachment, validate 8MB limit and real magic bytes,
 * compute SHA-256 + AES-GCM ciphertext, and store via the real vault controller.
 * Never logs file bytes or encryption keys.
 */
export async function processAndStoreTelegramDocument({
  fileUrl,
  docType,
  user,
  metadata = {}
}) {
  const response = await fetch(String(fileUrl));
  if (!response.ok) {
    return { success: false, error: `Could not download file from Telegram (HTTP ${response.status}).` };
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.length === 0) {
    return { success: false, error: 'The uploaded file is empty.' };
  }
  if (buffer.length > MAX_CALL_LETTER_BYTES) {
    return { success: false, error: 'File exceeds the 8 MB vault size limit.' };
  }

  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || !ALLOWED_CALL_LETTER_MIMES.has(detectedMime)) {
    return {
      success: false,
      error: 'Unsupported file format. Please send a real JPEG, PNG, WebP, or PDF.'
    };
  }

  const fileSha256 = await sha256Hex(buffer);
  const aesKey = await generatePassKey();
  const { ciphertext, iv } = await encryptAesGcm(buffer, aesKey);

  const existingDocs = await Document.find({ userId: user._id }).select('sha256').lean();
  const existingHashes = existingDocs.map((d) => d.sha256);
  const merkle = await buildMerkle([...existingHashes, fileSha256]);

  const sizeKB = Math.max(1, Math.round(buffer.length / 1024));
  const cleanMetadata = {
    previewSummary: `Uploaded via Telegram · ${sizeKB} KB`,
    mimeType: detectedMime,
    fileSizeKB: sizeKB,
    ...metadata
  };

  const payload = addDocumentSchema.parse({
    type: docType,
    ciphertext,
    iv,
    sha256: fileSha256,
    merkleRoot: merkle.root,
    leaves: merkle.leaves,
    trust: 'self-declared',
    source: 'upload',
    metadata: cleanMetadata
  });

  const saved = await saveVaultDocument(user, payload);
  if (!saved.success) {
    return {
      success: false,
      status: saved.status,
      error: saved.error || `Failed to save ${getDocLabel(docType)} to your vault.`
    };
  }

  return {
    success: true,
    document: saved.data?.document,
    detectedMime,
    sizeKB
  };
}
