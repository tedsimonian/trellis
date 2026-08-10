import { color, tokens, type ColorRole, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark } from '@trellis/domain';

/**
 * The have-or-need mark, as shape and colour rather than as drawing.
 *
 * The container spec card states the rule the whole component exists for: two
 * signals, shape and word, never colour alone. A tick, an empty box, a dashed
 * box, each with the word beside it. In direct sun the box outline is what
 * survives, and a gardener with a red-green deficiency reads the words.
 *
 * So the shape is the signal that carries the state and the colour only agrees
 * with it. Both live here, apart from the drawing, because a table of three
 * states can be proved distinct and a component cannot: the one thing worth
 * asserting about this mark is that no two of its states render the same.
 *
 * The geometry is the card's own: a 20dp square, a 2dp outline, a 6dp radius,
 * and the dash for the state nobody has answered yet.
 */

/**
 * The three shapes, which is the signal a gardener reads first.
 *
 * `tick` carries no box at all. The card draws the answered state as the check
 * glyph and the word, so all three states differ in outline before they differ
 * in hue.
 */
export type MarkShape = 'tick' | 'box' | 'dashedBox';

/** The two states that are drawn as an outline rather than as a glyph. */
export type MarkBoxShape = Exclude<MarkShape, 'tick'>;

/** What each state is drawn as. */
export const MARK_SHAPE = {
  have_it: 'tick',
  need_it: 'box',
  not_said: 'dashedBox',
} as const satisfies Readonly<Record<ReadinessMark, MarkShape>>;

/**
 * What colour the word beside the shape is written in.
 *
 * Growth ink is the scarcest colour in the palette and it is spent on the one
 * state that needs nothing further. The two states that mean "not sorted" step
 * down the reading ink instead, which is what keeps them quiet without making
 * them the same.
 */
export const MARK_LABEL_ROLE: Readonly<Record<ReadinessMark, ColorRole>> = {
  have_it: 'status.growth.ink',
  need_it: 'text.secondary',
  not_said: 'text.muted',
};

/**
 * The side of the square the shape is drawn in.
 *
 * The card draws both the box and the tick at 20dp, so the three states take
 * exactly the same room and the word beside them never moves.
 */
export const MARK_SHAPE_SIZE = tokens.icon.size.sm;

/** The outline of one of the two box states, ready to be laid out. */
export interface MarkBoxStyle {
  readonly borderColor: string;
  readonly borderRadius: number;
  readonly borderStyle: 'dashed' | 'solid';
  readonly borderWidth: number;
  readonly height: number;
  readonly width: number;
}

/**
 * The outline for a box state.
 *
 * @param shape - Which of the two outlined states is being drawn.
 * @param scheme - The palette the card is drawn in.
 * @returns The square, its weight, its corner and its dash.
 */
export function markBoxStyle(shape: MarkBoxShape, scheme: ColorScheme): MarkBoxStyle {
  return {
    borderColor: color('action.outline', scheme),
    borderRadius: tokens.radius.xs,
    borderStyle: shape === 'dashedBox' ? 'dashed' : 'solid',
    borderWidth: tokens.border.meaningful,
    height: MARK_SHAPE_SIZE,
    width: MARK_SHAPE_SIZE,
  };
}
