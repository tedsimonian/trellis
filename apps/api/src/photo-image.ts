import sharp from 'sharp';

const LONGEST_SIDE_PIXELS = 2048;
const MOST_INPUT_PIXELS = 50_000_000;
const JPEG_QUALITY = 82;
const PAPER_WHITE = '#ffffff';

const EVERY_LOADER = 'VipsForeignLoad';
const PHOTO_LOADERS = [
  'VipsForeignLoadJpegBuffer',
  'VipsForeignLoadPngBuffer',
  'VipsForeignLoadWebpBuffer',
];

sharp.block({ operation: [EVERY_LOADER] });
sharp.unblock({ operation: PHOTO_LOADERS });

/**
 * Redraws a photo as a plain JPEG. The redraw turns it upright and leaves behind everything the
 * camera wrote beside the pixels, the place it was taken included.
 *
 * @returns null when the bytes are not a whole JPEG, PNG or WebP photo.
 */
export async function privateJpeg(bytes: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(bytes, { limitInputPixels: MOST_INPUT_PIXELS })
      .rotate()
      .resize({
        width: LONGEST_SIDE_PIXELS,
        height: LONGEST_SIDE_PIXELS,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: PAPER_WHITE })
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer();
  } catch {
    return null;
  }
}
