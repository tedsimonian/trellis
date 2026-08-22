import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { tokens } from '@trellis/design-tokens';

import { PINNED_FACE_PATH, PINNED_FACE_WEIGHT_RANGE } from './pinned-face.js';

/**
 * The pinned face is a committed binary, and two claims are made about it in
 * prose: the README beside it records which file this is, and `pinned-face.ts`
 * declares the weight axis it covers.
 *
 * Neither claim can be read off the file by eye, so both are checked against the
 * bytes. A face swapped for another, or a scale that grows a weight the file
 * cannot draw, then fails here rather than in a picture nobody re-measured.
 */

/** Where the claims about the file are written down. */
const README = join(dirname(PINNED_FACE_PATH), 'README.md');

/** How a TrueType table directory is laid out: a 12 byte header, then 16 bytes a table. */
const TABLE_DIRECTORY_OFFSET = 12;

/** How wide one entry of that directory is, in bytes. */
const TABLE_ENTRY_BYTES = 16;

/** Where an entry's own offset sits inside it, in bytes. */
const TABLE_OFFSET_FIELD = 8;

/** How a variable font's axis record is laid out, as OpenType `fvar` states it. */
const FVAR = {
  /** Where the offset to the first axis record sits, from the table's start. */
  axesOffsetField: 4,
  /** Where the axis count sits. */
  countField: 8,
  /** Where the size of one axis record sits. */
  recordSizeField: 10,
  /** Where an axis record's minimum sits, inside the record. */
  minimumField: 4,
  /** Where its maximum sits. */
  maximumField: 12,
} as const;

/** How OpenType stores a fractional number in `fvar`: a signed 16.16 fixed point value. */
const FIXED_POINT_DIVISOR = 65_536;

/**
 * The range of one axis of a variable font, read out of the file itself.
 *
 * @param file - The font's bytes.
 * @param tag - The four character axis tag, such as `wght`.
 * @returns Its lowest and highest value.
 * @throws {Error} When the font carries no such axis.
 */
function axisRange(
  file: Buffer,
  tag: string,
): { readonly lowest: number; readonly highest: number } {
  const tables = file.readUInt16BE(4);
  let fvar = -1;
  for (let index = 0; index < tables; index += 1) {
    const entry = TABLE_DIRECTORY_OFFSET + index * TABLE_ENTRY_BYTES;
    if (file.toString('latin1', entry, entry + 4) === 'fvar') {
      fvar = file.readUInt32BE(entry + TABLE_OFFSET_FIELD);
    }
  }
  if (fvar < 0) throw new Error('The pinned face carries no fvar table, so it is not variable.');

  const axes = fvar + file.readUInt16BE(fvar + FVAR.axesOffsetField);
  const count = file.readUInt16BE(fvar + FVAR.countField);
  const size = file.readUInt16BE(fvar + FVAR.recordSizeField);
  for (let index = 0; index < count; index += 1) {
    const record = axes + index * size;
    if (file.toString('latin1', record, record + 4) !== tag) continue;
    return {
      lowest: file.readInt32BE(record + FVAR.minimumField) / FIXED_POINT_DIVISOR,
      highest: file.readInt32BE(record + FVAR.maximumField) / FIXED_POINT_DIVISOR,
    };
  }
  throw new Error(`The pinned face carries no ${tag} axis.`);
}

describe('the pinned face', () => {
  it('is the file its README records', () => {
    const digest = createHash('sha256').update(readFileSync(PINNED_FACE_PATH)).digest('hex');
    expect(readFileSync(README, 'utf8')).toContain(digest);
  });

  it('declares the weight axis the file actually carries', () => {
    const { lowest, highest } = axisRange(readFileSync(PINNED_FACE_PATH), 'wght');
    expect(PINNED_FACE_WEIGHT_RANGE).toBe(`${String(lowest)} ${String(highest)}`);
  });

  it('covers every weight the design system sets text in', () => {
    const { lowest, highest } = axisRange(readFileSync(PINNED_FACE_PATH), 'wght');
    const asked = Object.values(tokens.type.scale)
      .filter((step) => step.family === 'text')
      .map((step) => Number(step.weight));
    const uncovered = asked.filter((weight) => weight < lowest || weight > highest);
    expect(uncovered).toEqual([]);
  });
});
