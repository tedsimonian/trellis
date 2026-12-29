import assert from 'node:assert/strict';
import { it } from 'node:test';

import sharp from 'sharp';

import { privateJpeg } from './photo-image.js';

const WIDE = 40;
const SHORT = 20;
const SIDEWAYS_ORIENTATION = 6;
const HUGE_SIDE = 3000;
const LONGEST_KEPT_SIDE = 2048;

function plainPhoto(width = WIDE, height = SHORT) {
  return sharp({ create: { width, height, channels: 3, background: '#3a7d2c' } });
}

void it('leaves the place a photo was taken behind', async () => {
  const located = await plainPhoto()
    .jpeg()
    .withExif({
      IFD0: { Make: 'GardenPhone' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '35/1 11/1 53/1' },
    })
    .toBuffer();
  assert.ok((await sharp(located).metadata()).exif, 'the sample must carry a location');

  const kept = await privateJpeg(located);

  assert.ok(kept);
  const metadata = await sharp(kept).metadata();
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.xmp, undefined);
  assert.equal(kept.includes('GardenPhone'), false);
});

void it('turns a sideways photo upright', async () => {
  const sideways = await plainPhoto()
    .jpeg()
    .withMetadata({ orientation: SIDEWAYS_ORIENTATION })
    .toBuffer();
  const kept = await privateJpeg(sideways);
  assert.ok(kept);
  const { width, height } = await sharp(kept).metadata();
  assert.deepEqual({ width, height }, { width: SHORT, height: WIDE });
});

void it('keeps PNG and WebP photos as JPEG, no wider than a page needs', async () => {
  const large = plainPhoto(HUGE_SIDE, SHORT);
  for (const bytes of [
    await large.clone().png().toBuffer(),
    await large.clone().webp().toBuffer(),
  ]) {
    const kept = await privateJpeg(bytes);
    assert.ok(kept);
    const { format, width } = await sharp(kept).metadata();
    assert.deepEqual({ format, width }, { format: 'jpeg', width: LONGEST_KEPT_SIDE });
  }
});

void it('refuses anything that is not a whole photo', async () => {
  const whole = await plainPhoto(HUGE_SIDE, HUGE_SIDE).jpeg().toBuffer();
  const refused = [
    Buffer.alloc(0),
    Buffer.from('not a photo'),
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'),
    await plainPhoto().gif().toBuffer(),
    whole.subarray(0, whole.byteLength / 2),
  ];
  for (const bytes of refused) assert.equal(await privateJpeg(bytes), null);
});
