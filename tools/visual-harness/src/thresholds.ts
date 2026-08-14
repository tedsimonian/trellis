/**
 * Every number the verdict turns on, in one file, each with the evidence it was
 * set from.
 *
 * A comparison tuned until it is green is worse than no comparison, because it
 * lies. So none of these is a round number that felt right: the colour limit is
 * derived from the design system's own palette, and the two floors were read off
 * a calibration run over the whole captured surface set on 2026-08-14, recorded
 * in `docs/visual-comparison-2026-08-14.md`. Moving one of them means arguing
 * against those measurements rather than against a preference.
 */

import { tokens } from '@trellis/design-tokens';

import { THEMES } from './device.js';
import { oklabOfHex } from './oklab.js';

/** The five statuses the design system publishes, each in four tones. */
const STATUSES = ['growth', 'due', 'late', 'cold', 'rest'] as const;

/** The four tones each status is published in. */
const STATUS_TONES = ['ink', 'base', 'surface', 'line'] as const;

/**
 * The distance between two colours across the two colour axes alone.
 *
 * Lightness is left out because structural similarity already scores it, and
 * counting it twice would let a lightness difference set the colour verdict.
 *
 * @param first - One colour.
 * @param second - The other.
 * @returns How far apart they are.
 */
export function chromaDistance(first: readonly number[], second: readonly number[]): number {
  return Math.hypot((first[1] ?? 0) - (second[1] ?? 0), (first[2] ?? 0) - (second[2] ?? 0));
}

/**
 * Works out the colour limit from the published palette.
 *
 * @returns The smallest distance between two statuses of the same tone.
 */
function smallestStatusDistance(): number {
  let smallest = Infinity;
  for (const scheme of THEMES) {
    for (const tone of STATUS_TONES) {
      const colours = STATUSES.map((status) =>
        oklabOfHex(tokens.color[scheme][`status.${status}.${tone}`]),
      );
      for (const [index, colour] of colours.entries()) {
        for (const other of colours.slice(index + 1)) {
          smallest = Math.min(smallest, chromaDistance(colour, other));
        }
      }
    }
  }
  return smallest;
}

/**
 * The colour distance at which two colours are called different, in Oklab.
 *
 * Derived rather than chosen: the smallest distance between two statuses of the
 * same tone in either palette, which is the smallest colour difference the
 * design system requires a gardener to be able to tell apart. Below it two
 * colours are as close as two the system already asks a person to distinguish;
 * at it or above, one status has been drawn as another.
 *
 * On token version 3.3.0 the binding pair is `status.due.surface` against
 * `status.late.surface` in the light palette, at 0.0158. Those two are 0.0018
 * apart in lightness, which is why this measure carries a colour term at all:
 * structural similarity over lightness alone cannot see that swap.
 */
export const CHROMA_LIMIT = smallestStatusDistance();

/**
 * How poorly one cell has to score before it is called part of the difference.
 *
 * This decides what the contact sheet paints and where the reported box is, and
 * not on its own whether a pair passes. It sits below the structure floor
 * because a cell is one small box rather than a whole picture: a screen that is
 * right everywhere but one card should point at that card rather than at itself.
 *
 * Read off the calibration run. Between two drawings of one screen that differ
 * only in one control's label, a tenth of the cells fell through this figure and
 * every one of them was on that control; raising it further started painting the
 * whole of a text block whose words had changed.
 */
export const CELL_FLOOR = 0.75;

/**
 * How similar the two structures have to be before a pair is called a match.
 *
 * Read off the calibration run of 2026-08-14, which measured two sets against
 * each other: 132 pairs of genuinely different screens of one product, and 24
 * pairs that are two drawings of one screen with different things on it. The
 * whole of both sets is in `docs/visual-comparison-2026-08-14.md`.
 *
 * No pair of different screens reached 0.856. The highest was the app's own
 * sign-in card against its own Account screen in the light palette, at 0.855,
 * and the four next highest are the same shape of thing: two sparse screens
 * each holding one block on a plain ground. So the floor is the next hundredth
 * above the whole of that set, which is what makes it a measurement rather than
 * a preference, and a later sample that reaches it is a reason to derive this
 * again rather than to move it by hand.
 *
 * The two sets overlap, and the floor is set from the first of them on purpose.
 * One screen drawn twice with different content runs from 0.674 to 0.997, so
 * fourteen of those 24 pairs sit below this floor and a real pair as different
 * as those would be called drifted. That is the trade taken deliberately: a difference
 * flagged that a person then dismisses off the contact sheet costs a minute,
 * and a difference missed costs a release. No figure separates the two sets,
 * because they are a continuum rather than two populations.
 */
export const STRUCTURE_FLOOR = 0.86;

/**
 * How much structural agreement a pixel needs before its colour is judged.
 *
 * The same figure as the cell floor and for the same reason: it is the level at
 * which the two sides are taken to be drawing the same thing in the same place.
 *
 * This restriction is what makes the colour term worth having. Measured over the
 * whole picture, a colour mean moves with the content, so it separates a wrong
 * palette from a different day no better than the structure does. Measured only
 * where the structure already agrees, it asks a question of its own: of the
 * parts both sides do draw the same, are they drawn in the same colours.
 */
export const STRUCTURE_AGREES = CELL_FLOOR;

/**
 * How much of a picture has to agree structurally before its colour is reported.
 *
 * Under this there is not enough of the two pictures drawing the same thing for
 * a colour mean over them to say anything, so the colour is reported as not
 * measurable rather than as a number. A pair that agrees on less than a tenth of
 * itself has already failed the structure floor several times over, so nothing
 * is let through by this.
 */
export const COLOUR_SAMPLE_SHARE = 0.1;

/**
 * How closely the colours have to agree, over the parts that agree structurally.
 *
 * Read off the same calibration run, and from the second set rather than the
 * first. Colour cannot do the structure's job: over all 132 pairs of different
 * screens it runs the whole way from 0.137 to 1.000, because it follows whatever
 * the two happen to draw in the same place. It is a second question asked only
 * of the pairs the structure floor has already let through.
 *
 * Of the ten pairs in that set that clear the structure floor, the lowest colour
 * agreement is 0.905, the app's Account screen against the same screen carrying
 * a failure card, whose ruled panel is the one thing on it drawn in a colour the
 * plain screen does not use. This floor sits immediately under that: everything
 * that is one screen twice stays above it, and a shape filled with a colour the
 * other side does not use there falls through it.
 */
export const COLOUR_FLOOR = 0.9;
