import multer from 'multer';

// FEATURE: Allow only JPEG, PNG, WebP, and PDF up to 8 MB; magic-byte check runs in validator.js.
const supportedMimeTypes = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!supportedMimeTypes.has(file.mimetype)) {
      const error = new Error('Only JPEG, PNG, WebP, and PDF files are supported');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  }
});

export const uploadCallLetter = upload.single('file');
