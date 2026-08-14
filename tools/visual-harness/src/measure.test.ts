import { describe, expect, it } from 'vitest';

import { color, tokens } from '@trellis/design-tokens';

import { colourAgreementOf, comparePair, measurePair, verdictOf, type Score } from './measure.js';
import { oklabOfHex } from './oklab.js';
import { canvasOf, fill, type Raster } from './raster.js';
import { CELL } from './region.js';
import { ssimMap } from './ssim.js';
import {
  CELL_FLOOR,
  CHROMA_LIMIT,
  chromaDistance,
  COLOUR_FLOOR,
  STRUCTURE_FLOOR,
} from './thresholds.js';

/**
 * What the two scores mean, held against pictures whose answer is known before
 * the measure runs.
 *
 * The floors themselves are calibration rather than arithmetic and their
 * evidence is in `docs/visual-comparison-2026-08-14.md`. What is provable here
 * is the thing the calibration rests on: that the shape score answers about
 * shape, that the colour score answers about colour, and that neither one can
 * answer for the other. A measure where a moved word reads as a changed colour
 * cannot have a colour floor set on it at all, which is the mistake this design
 * was walked back from.
 */

/** A ground both test pictures are painted, chosen off the palette rather than invented. */
const GROUND = color('bg.canvas', 'light');

/** The size of the test pictures, big enough for the window to have room on every side. */
const SIZE = 64;

/**
 * A picture with one block of a second colour in the middle of it.
 *
 * @param ground - The background, as a hex string from the palette.
 * @param block - The block, as a hex string from the palette.
 * @param offset - How far down the block sits, so that two pictures can differ by shape alone.
 * @returns The picture.
 */
function pictureOf(ground: string, block: string, offset = 0): Raster {
  const canvas = canvasOf(SIZE, SIZE, bytesOf(ground));
  fill(canvas, { x: 16, y: 16 + offset, width: 32, height: 16 }, bytesOf(block));
  return canvas;
}

/**
 * The three bytes of a hex colour.
 *
 * @param hex - The colour, as `#rrggbb`.
 * @returns Its red, green and blue.
 */
function bytesOf(hex: string): readonly number[] {
  const value = Number.parseInt(hex.slice(1), 16);
  const byte = 0xff;
  const green = 8;
  const red = 16;
  return [(value >> red) & byte, (value >> green) & byte, value & byte];
}

describe('the shape score', () => {
  it('is one for a picture against itself', () => {
    const picture = pictureOf(GROUND, color('status.growth.base', 'light'));
    const maps = comparePair(picture, picture);
    expect(measurePair(maps, []).structure).toBeCloseTo(1, 6);
  });

  it('falls when something moves and nothing changes colour', () => {
    const still = pictureOf(GROUND, color('status.growth.base', 'light'));
    const moved = pictureOf(GROUND, color('status.growth.base', 'light'), 8);
    expect(measurePair(comparePair(still, moved), []).structure).toBeLessThan(STRUCTURE_FLOOR);
  });

  it('refuses two pictures of different sizes rather than scaling one', () => {
    expect(() => ssimMap(new Float64Array(4), new Float64Array(9), 3, 3)).toThrow(
      /without scaling/u,
    );
  });
});

describe('the colour score', () => {
  /**
   * The two palette colours the chroma limit itself was read from.
   *
   * They are one design-system step apart and differ in lightness by less than
   * two parts in a thousand, so a measure without a colour term cannot tell them
   * apart at all. That is the whole reason there is a colour term.
   */
  const first = color('status.due.surface', 'light');
  const second = color('status.late.surface', 'light');

  it('is one for a picture against itself', () => {
    const picture = pictureOf(GROUND, first);
    expect(measurePair(comparePair(picture, picture), []).colour).toBeCloseTo(1, 6);
  });

  it('is nothing for a block repainted one design-system step away', () => {
    const before = pictureOf(GROUND, first);
    const after = pictureOf(GROUND, second);
    const measurement = measurePair(comparePair(before, after), []);
    expect(measurement.structure).toBeGreaterThan(STRUCTURE_FLOOR);
    expect(measurement.colour ?? 1).toBeLessThan(COLOUR_FLOOR);
  });

  it('reaches nothing exactly at the chroma limit and no sooner', () => {
    expect(colourAgreementOf(0)).toBe(1);
    expect(colourAgreementOf(CHROMA_LIMIT)).toBe(0);
    expect(colourAgreementOf(CHROMA_LIMIT * 2)).toBe(0);
  });

  it('takes the limit from the closest two statuses the palette draws', () => {
    expect(chromaDistance(oklabOfHex(first), oklabOfHex(second))).toBeCloseTo(CHROMA_LIMIT, 6);
  });

  it('ignores lightness, because the shape score has already scored it', () => {
    const pale = oklabOfHex(color('bg.canvas', 'light'));
    const dark = oklabOfHex(color('bg.canvas', 'dark'));
    expect(Math.abs(pale[0] - dark[0])).toBeGreaterThan(0.5);
    expect(chromaDistance(pale, dark)).toBeLessThan(CHROMA_LIMIT * 2);
  });
});

describe('the verdict', () => {
  /**
   * A score, written out so a threshold case reads as the case it is.
   *
   * @param structure - The shape score.
   * @param colour - The colour score, or null where too little of the picture could carry one.
   * @returns The score.
   */
  const scored = (structure: number, colour: number | null): Score => ({
    structure,
    colour,
    judged: SIZE * SIZE,
    colourJudged: colour === null ? 0 : SIZE * SIZE,
  });

  it('matches only when both scores clear their own floor', () => {
    expect(verdictOf(scored(STRUCTURE_FLOOR, COLOUR_FLOOR))).toBe('matches');
    expect(verdictOf(scored(STRUCTURE_FLOOR - 0.001, COLOUR_FLOOR))).toBe('drifted');
    expect(verdictOf(scored(STRUCTURE_FLOOR, COLOUR_FLOOR - 0.001))).toBe('drifted');
  });

  it('is decided on shape alone where too little of the picture could carry a colour', () => {
    expect(verdictOf(scored(STRUCTURE_FLOOR, null))).toBe('matches');
    expect(verdictOf(scored(STRUCTURE_FLOOR - 0.001, null))).toBe('drifted');
  });
});

describe('where the difference is', () => {
  it('points at the part of the screen that moved and not at the rest', () => {
    const still = pictureOf(GROUND, color('status.growth.base', 'light'));
    const moved = pictureOf(GROUND, color('status.growth.base', 'light'), 8);
    const measurement = measurePair(comparePair(still, moved), []);
    const box = measurement.concentration;
    expect(box).not.toBeNull();
    expect(box?.y).toBeGreaterThanOrEqual(16 - CELL * 2);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(32 + 8 + CELL * 3);
    expect(measurement.driftedShare).toBeGreaterThan(0);
    expect(measurement.driftedShare).toBeLessThan(1);
  });

  it('says nothing about a picture that matches', () => {
    const picture = pictureOf(GROUND, color('status.growth.base', 'light'));
    const measurement = measurePair(comparePair(picture, picture), []);
    expect(measurement.concentration).toBeNull();
    expect(measurement.driftedShare).toBe(0);
    expect(measurement.where).toBe('nowhere');
  });

  it('leaves a cell out of the account when the register excused it', () => {
    const still = pictureOf(GROUND, color('status.growth.base', 'light'));
    const moved = pictureOf(GROUND, color('status.growth.base', 'light'), 8);
    const maps = comparePair(still, moved);
    const whole = measurePair(maps, []);
    const excused = measurePair(maps, [{ x: 0, y: 0, width: SIZE, height: SIZE }]);
    expect(whole.judged).toBe(SIZE * SIZE);
    expect(excused.judged).toBe(0);
    expect(excused.driftedShare).toBe(0);
  });
});

describe('the cell floor', () => {
  it('sits under the shape floor, so a picture can drift in places and still match', () => {
    expect(CELL_FLOOR).toBeLessThan(STRUCTURE_FLOOR);
  });

  it('is measured over the smallest square the design system can move anything by', () => {
    expect(CELL).toBe(tokens.space['2xs']);
  });
});
