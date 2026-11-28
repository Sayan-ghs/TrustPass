import sharp from 'sharp';

// FEATURE: Preprocess images (apply EXIF orientation, resize max 2400px, convert to JPEG, strip metadata).
// PDFs are returned untouched.
export async function preprocessCallLetter(buffer, detectedMime) {
  if (detectedMime === 'application/pdf') {
    return {
      buffer,
      mimeType: 'application/pdf',
      lowQuality: false
    };
  }

  const meta = await sharp(buffer).metadata();
  const longestSide = Math.max(meta.width || 0, meta.height || 0);
  const lowQuality = longestSide > 0 && longestSide < 600;

  const processedBuffer = await sharp(buffer)
    .rotate()
    .resize({
      width: 2400,
      height: 2400,
      fit: 'inside',
      withoutEnlargement: true
    })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();

  return {
    buffer: processedBuffer,
    mimeType: 'image/jpeg',
    lowQuality
  };
}
