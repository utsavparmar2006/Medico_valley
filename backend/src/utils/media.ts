import path from 'path';
import sharp from 'sharp';

// The production server has under 1GB of RAM, so keep libvips memory use low.
sharp.cache(false);
sharp.concurrency(1);

export const MAX_IMAGE_DIMENSION = 2400;
export const PHOTO_WEBP_QUALITY = 82;
export const GRAPHIC_WEBP_QUALITY = 90;

// Re-encoding is skipped unless it saves at least this fraction of the original size.
const MIN_SAVINGS_RATIO = 0.1;

const OPTIMIZABLE_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/tiff']);
const OPTIMIZABLE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff']);
const GRAPHIC_EXTENSIONS = new Set(['.png']);

export interface OptimizedImage {
  buffer: Buffer;
  contentType: string;
  extension: string;
}

export function isOptimizableImage(contentType?: string, fileName?: string): boolean {
  if (contentType && OPTIMIZABLE_MIME_TYPES.has(contentType.toLowerCase())) {
    return true;
  }
  if (fileName && OPTIMIZABLE_EXTENSIONS.has(path.extname(fileName).toLowerCase())) {
    return true;
  }
  return false;
}

/**
 * Resizes (never enlarges) and converts JPEG/PNG/TIFF to WebP.
 * Returns null when the result would not be meaningfully smaller,
 * so the caller can keep the original bytes.
 */
export async function optimizeImage(
  input: Buffer | string,
  originalSize: number,
  fileName?: string
): Promise<OptimizedImage | null> {
  const ext = fileName ? path.extname(fileName).toLowerCase() : '';
  const quality = GRAPHIC_EXTENSIONS.has(ext) ? GRAPHIC_WEBP_QUALITY : PHOTO_WEBP_QUALITY;

  const output = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({
      width: MAX_IMAGE_DIMENSION,
      height: MAX_IMAGE_DIMENSION,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality, effort: 5, smartSubsample: true })
    .toBuffer();

  if (output.length >= originalSize * (1 - MIN_SAVINGS_RATIO)) {
    return null;
  }

  return { buffer: output, contentType: 'image/webp', extension: '.webp' };
}
