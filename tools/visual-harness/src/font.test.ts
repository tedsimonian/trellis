import { describe, expect, it } from 'vitest';

import { faceCharacters, GLYPH_HEIGHT, GLYPH_WIDTH, glyphPixel, textWidth } from './font.js';
import { THEMES } from './device.js';
import { APP_SURFACES, PROTOTYPE_SURFACES } from './surfaces.js';

/**
 * A contact sheet writes its own words into itself, from a 5 by 7 bitmap face
 * built here rather than from a font file.
 *
 * That is the right trade for a picture nobody has to install anything to read,
 * and it has one failure mode: a character with no glyph draws nothing at all
 * and takes its cell anyway. So a surface named with a character the face does
 * not carry would be labelled with a hole in the middle of its own name, and
 * nothing would say so.
 *
 * The face is therefore checked against the words a sheet can actually write:
 * every surface name in both catalogues, both palette names, and the summary
 * line's own punctuation.
 */

/** What a sheet's summary line is built out of, beyond the names and the digits. */
const SUMMARY_CHARACTERS = 'SHAPE COLOUR CELLS DRIFTED MATCHES EXCLUDED AGAINST 0123456789.%';

describe('the bitmap face', () => {
  it('draws every character the surfaces are named with', () => {
    const written = [
      ...APP_SURFACES.map((surface) => surface.name),
      ...PROTOTYPE_SURFACES.map((surface) => surface.name),
      ...THEMES,
      SUMMARY_CHARACTERS,
    ]
      .join('')
      .toUpperCase();
    const drawable = new Set(faceCharacters());
    const missing = [...new Set(written)].filter((character) => !drawable.has(character));
    expect(missing).toEqual([]);
  });

  it('gives every glyph the same box', () => {
    const wrong = faceCharacters().filter((character) => {
      for (let y = 0; y < GLYPH_HEIGHT; y += 1) {
        for (let x = 0; x < GLYPH_WIDTH; x += 1) glyphPixel(character, x, y);
      }
      return glyphPixel(character, GLYPH_WIDTH, 0) || glyphPixel(character, 0, GLYPH_HEIGHT);
    });
    expect(wrong).toEqual([]);
  });

  it('lights nothing for a space, and something for every other character', () => {
    const lit = (character: string): boolean => {
      for (let y = 0; y < GLYPH_HEIGHT; y += 1) {
        for (let x = 0; x < GLYPH_WIDTH; x += 1) if (glyphPixel(character, x, y)) return true;
      }
      return false;
    };
    expect(lit(' ')).toBe(false);
    const blank = faceCharacters().filter((character) => character !== ' ' && !lit(character));
    expect(blank).toEqual([]);
  });

  it('measures a label as the glyphs plus the gaps between them', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('A')).toBe(GLYPH_WIDTH);
    expect(textWidth('AB')).toBe(GLYPH_WIDTH * 2 + 1);
  });
});
