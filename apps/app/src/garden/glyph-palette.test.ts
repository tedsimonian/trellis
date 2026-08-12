import { tokens } from '@trellis/design-tokens';
import { LEAF_TONE_VALUES, type LeafTone } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { colourOf } from './garden.test-helper';
import { glyphPalette, SPENT_PALETTE, type GlyphPalette } from './glyph-palette';

/**
 * The claim these tests hold is the design system's own: a beetroot and a radish
 * are the same silhouette in different colours. Nothing here renders anything,
 * because the claim is about colours.
 */

/**
 * Two of the three curated crops drawn as a vine, which must not come out alike.
 *
 * Their harvest colours are left out on purpose. The vine draws one now, but it
 * is a single band at the foot of the plant and measurement says it does not
 * separate these two: a courgette's skin and a cucumber's are both dark greens
 * off the same family, and at the size a crowded container draws them the leaf
 * tone is what a gardener actually reads. So the claim worth holding here is
 * still the one about foliage, and stating a crop part would let a difference
 * nobody can see stand in for one they can.
 */
const COURGETTE = { leaf: 'leaf3', cropPart: undefined } as const;
const CUCUMBER = { leaf: 'leaf2', cropPart: undefined } as const;

/** The one seeded crop whose harvest the root silhouette actually draws. */
const RADISH = colourOf('radish');

/** Every tone a palette carries, so two palettes can be compared as a whole. */
function tones(palette: GlyphPalette): readonly string[] {
  return [
    palette.leaf1,
    palette.leaf2,
    palette.leaf3,
    palette.leaf4,
    palette.fruit,
    palette.root,
    palette.bloom,
    palette.bulb,
    palette.eye,
    palette.seed,
  ];
}

/** Every colour the earth palette publishes, which is the whole set a crop may draw from. */
const EARTH = new Set<string>(Object.values(tokens.color.earth));

describe('two crops on one silhouette', () => {
  it('are drawn in different colours', () => {
    expect(tones(glyphPalette(COURGETTE))).not.toStrictEqual(tones(glyphPalette(CUCUMBER)));
  });

  it('differ in their foliage and not only in the part that is eaten', () => {
    // A difference confined to `crop_part` would rest the whole of telling these
    // two apart on one small band at the foot of the plant, which measurement
    // says a gardener cannot read at garden size.
    const courgette = glyphPalette(COURGETTE);
    const cucumber = glyphPalette(CUCUMBER);
    expect([courgette.leaf1, courgette.leaf2, courgette.leaf3, courgette.leaf4]).not.toStrictEqual([
      cucumber.leaf1,
      cucumber.leaf2,
      cucumber.leaf3,
      cucumber.leaf4,
    ]);
  });

  it('keep at least two greens each, so neither goes flat', () => {
    for (const crop of [COURGETTE, CUCUMBER, RADISH]) {
      const palette = glyphPalette(crop);
      const greens = new Set([palette.leaf1, palette.leaf2, palette.leaf3, palette.leaf4]);
      expect(greens.size).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('the part that is eaten', () => {
  it('takes the colour off the crop record wherever a shape draws one', () => {
    const palette = glyphPalette(RADISH);
    expect([palette.root, palette.fruit, palette.bloom]).toStrictEqual([
      RADISH.cropPart,
      RADISH.cropPart,
      RADISH.cropPart,
    ]);
  });

  it('leaves the soil and the flower eye alone, because neither is the plant', () => {
    const palette = glyphPalette(RADISH);
    expect(palette.seed).toBe(tokens.color.earth.soilWet);
    expect(palette.eye).toBe(tokens.color.earth.soilDry);
    expect(palette.bulb).toBe(tokens.color.neutral['paper-50']);
  });
});

describe('a crop that names no colours', () => {
  it('is drawn exactly as the design system draws it', () => {
    const palette = glyphPalette({ leaf: undefined, cropPart: undefined });
    expect(palette.leaf1).toBe(tokens.color.earth.leaf1);
    expect(palette.leaf2).toBe(tokens.color.earth.leaf2);
    expect(palette.leaf3).toBe(tokens.color.earth.leaf3);
    expect(palette.leaf4).toBe(tokens.color.earth.leaf4);
    expect(palette.fruit).toBe(tokens.color.earth.fruit);
    expect(palette.root).toBe(tokens.color.earth.root);
    expect(palette.bloom).toBe(tokens.color.earth.bloom);
  });

  it('still draws when only one of the two is missing', () => {
    const noLeaf = glyphPalette({ leaf: undefined, cropPart: RADISH.cropPart });
    expect(noLeaf.leaf1).toBe(tokens.color.earth.leaf1);
    expect(noLeaf.root).toBe(RADISH.cropPart);

    const noHarvest = glyphPalette({ leaf: 'leaf4', cropPart: undefined });
    expect(noHarvest.leaf1).toBe(tokens.color.earth.leaf3);
    expect(noHarvest.root).toBe(tokens.color.earth.root);
  });
});

describe('every step of the leaf ramp', () => {
  it('draws only greens the design system publishes', () => {
    for (const tone of LEAF_TONE_VALUES) {
      const palette = glyphPalette({ leaf: tone, cropPart: undefined });
      for (const green of [palette.leaf1, palette.leaf2, palette.leaf3, palette.leaf4]) {
        expect(EARTH.has(green)).toBe(true);
      }
    }
  });

  it('gives every step a set of greens no other step produces', () => {
    const seen = new Set<string>();
    for (const tone of LEAF_TONE_VALUES) {
      const palette = glyphPalette({ leaf: tone, cropPart: undefined });
      seen.add([palette.leaf1, palette.leaf2, palette.leaf3, palette.leaf4].join());
    }
    expect(seen.size).toBe(LEAF_TONE_VALUES.length);
  });

  it('runs from light to dark within one plant, however far along the ramp it starts', () => {
    for (const tone of LEAF_TONE_VALUES) {
      const palette = glyphPalette({ leaf: tone, cropPart: undefined });
      const positions = [palette.leaf1, palette.leaf2, palette.leaf3, palette.leaf4].map((green) =>
        LEAF_TONE_VALUES.findIndex((name) => tokens.color.earth[name] === green),
      );
      expect(positions).toStrictEqual([...positions].sort((left, right) => left - right));
    }
  });
});

describe('a spent plant', () => {
  it('is the same one colour whichever crop it was', () => {
    expect(new Set(tones(SPENT_PALETTE))).toStrictEqual(new Set([tokens.color.earth.spent]));
  });

  it('does not depend on what the record said', () => {
    const anyTone: LeafTone = 'leaf4';
    expect(glyphPalette({ leaf: anyTone, cropPart: RADISH.cropPart })).not.toStrictEqual(
      SPENT_PALETTE,
    );
  });
});
