import { tokens } from '@trellis/design-tokens';
import { LEAF_TONE_VALUES, type LeafTone } from '@trellis/domain';

/**
 * The colours one plant is drawn in, worked out before anything is drawn.
 *
 * Eleven silhouettes carry every crop, so two crops on the same silhouette are
 * the same drawing and colour is the only thing left to tell them apart. That
 * is the design system's own mitigation for reusing a shape, and this module is
 * where it is applied: a crop record names a step of the earth palette's leaf
 * ramp and the colour of the part that is harvested, and those two answers
 * become the tones the glyph fills its shapes with.
 *
 * It is pure TypeScript with no React in it, like the rest of `garden/`, because
 * the claim worth proving is that a courgette and a cucumber come out different,
 * and that is a claim about colours rather than about a rendered tree.
 */

/** The tones one glyph is drawn from. */
export interface GlyphPalette {
  /**
   * Four steps of green, lightest to darkest, within one plant.
   *
   * They are slots rather than token names. A glyph puts its newest growth in
   * `leaf1` and its oldest and lowest mass in `leaf4`, so the ramp reads as
   * depth, and which four tones fill the slots is what the crop's own record
   * decides.
   */
  readonly leaf1: string;
  readonly leaf2: string;
  readonly leaf3: string;
  readonly leaf4: string;
  /** The part that is harvested, wherever the shape draws one. */
  readonly fruit: string;
  readonly root: string;
  readonly bloom: string;
  /** The bulb at the foot of an allium, which is the palest thing in the set. */
  readonly bulb: string;
  /** The eye at the centre of an open flower. */
  readonly eye: string;
  /**
   * The woody trunk of a tree, which is the one part of a plant that is not green.
   *
   * The same for every tree, because bark is not what tells an apple from a
   * walnut and a crop record has no field that would say. It is the palette's
   * `timber`, which the design system already carries for the sawn sides of a
   * raised bed, so a trunk and a bed frame are one material.
   */
  readonly bark: string;
  /** Seed in the ground, which is the colour of wet soil because that is where it is. */
  readonly seed: string;
}

/** What a crop record says about how it is coloured, as the drawing needs it. */
export interface CropColours {
  /** The step of the leaf ramp this crop's foliage sits on. */
  readonly leaf: LeafTone | undefined;
  /** The colour of the part that is harvested, as the record's own hex. */
  readonly cropPart: string | undefined;
}

/**
 * The leaf ramp, lightest to darkest.
 *
 * Taken from the enumeration rather than listed here, because the catalogue
 * declares that order and `packages/domain/src/leaf-tone.test.ts` holds it
 * against the palette's own measured lightness.
 */
const RAMP = LEAF_TONE_VALUES;

/**
 * The step a crop that names none is drawn on.
 *
 * `leaf2` and not the first step: it is the step that puts the four slots back
 * on `leaf1` to `leaf4`, which is exactly how the design system's plant glyph
 * card draws every archetype. So a record with no colour on it is drawn the way
 * the system draws it, rather than in a colour this file chose.
 */
const DEFAULT_LEAF: LeafTone = 'leaf2';

/**
 * Where each slot sits relative to the crop's own tone.
 *
 * One step lighter for new growth, the crop's own tone for the mass it is
 * recognised by, then two steps darker for stem and shade. The ramp has four
 * steps and a glyph has four slots, so a crop at either end of the ramp runs out
 * of room and repeats its last tone. That costs some depth inside one plant and
 * it is what buys the difference between two plants, which is the trade the
 * design system asked for.
 */
const SLOT_OFFSETS = { leaf1: -1, leaf2: 0, leaf3: 1, leaf4: 2 } as const;

/** The tones that are the same for every crop, because none of them is the plant. */
const SHARED = {
  bulb: tokens.color.neutral['paper-50'],
  eye: tokens.color.earth.soilDry,
  bark: tokens.color.earth.timber,
  seed: tokens.color.earth.soilWet,
} as const;

/**
 * One step of the ramp, by position, kept inside the ramp at both ends.
 *
 * @param position - Where the slot wants to sit, which may be off either end.
 * @returns The tone at that step.
 */
function step(position: number): string {
  const held = Math.min(Math.max(position, 0), RAMP.length - 1);
  return tokens.color.earth[RAMP[held] ?? DEFAULT_LEAF];
}

/**
 * The colours one living crop is drawn in.
 *
 * @param colours - What the crop record says, either field of which may be absent.
 * @returns The tones its glyph fills its shapes with.
 */
export function glyphPalette(colours: CropColours): GlyphPalette {
  const base = RAMP.indexOf(colours.leaf ?? DEFAULT_LEAF);
  const harvest = colours.cropPart;

  return {
    leaf1: step(base + SLOT_OFFSETS.leaf1),
    leaf2: step(base + SLOT_OFFSETS.leaf2),
    leaf3: step(base + SLOT_OFFSETS.leaf3),
    leaf4: step(base + SLOT_OFFSETS.leaf4),
    // A crop that names no harvest colour keeps the palette's own, which is the
    // tone the design system drew that archetype's harvest in: the fruit came
    // off a tomato and the root off a radish in the first place.
    fruit: harvest ?? tokens.color.earth.fruit,
    root: harvest ?? tokens.color.earth.root,
    bloom: harvest ?? tokens.color.earth.bloom,
    ...SHARED,
  };
}

/**
 * The colours a spent plant is drawn in: the same shape, drained.
 *
 * A plant that has finished and a plant that died are drawn identically. The
 * difference is what the diary says about it, never what the drawing claims, and
 * a dedicated dead-plant glyph would be the interface passing judgement. The
 * design system carries one colour for this and every tone becomes it, so the
 * silhouette survives and nothing inside it competes for attention. A spent
 * courgette and a spent cucumber are therefore the same drawing again, which is
 * correct: what is left is the plant, never the crop it carried.
 */
export const SPENT_PALETTE: GlyphPalette = {
  leaf1: tokens.color.earth.spent,
  leaf2: tokens.color.earth.spent,
  leaf3: tokens.color.earth.spent,
  leaf4: tokens.color.earth.spent,
  fruit: tokens.color.earth.spent,
  root: tokens.color.earth.spent,
  bloom: tokens.color.earth.spent,
  bulb: tokens.color.earth.spent,
  eye: tokens.color.earth.spent,
  bark: tokens.color.earth.spent,
  seed: tokens.color.earth.spent,
};
