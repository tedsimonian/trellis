import { tokens } from '@trellis/design-tokens';

/**
 * The figures the three pips on a working control are drawn at.
 *
 * Three constants `./controls` imports, kept together because they are one mark
 * read off one design record rather than three unrelated styles.
 */

/**
 * How wide and tall one of the three pips on a working control is, in dp.
 *
 * `component-controls.html` draws `width:6px;height:6px` on each. Six is under
 * the icon scale's first step on purpose: they are punctuation inside a label
 * rather than a glyph beside one, and a 20dp mark there would outweigh the word
 * the gardener is trying to read.
 */
export const WORKING_PIP_SIZE = 6;

/**
 * How far apart those pips stand, in dp.
 *
 * `gap:4px` on the row that holds them, which is `space.2xs`.
 */
export const WORKING_PIP_GAP = tokens.space['2xs'];

/**
 * How solid each pip is, in the order they are drawn.
 *
 * The same three figures the card draws, on every control that has a working
 * state: `opacity:.9`, `.55` and `.25`. They fade rather than move, because the
 * card is explicit that the three dots are static: a pulse on them is
 * decoration, and reduce-motion would have to drop it, which would leave the
 * state with nothing saying it.
 */
export const WORKING_PIP_OPACITIES = [0.9, 0.55, 0.25] as const;
