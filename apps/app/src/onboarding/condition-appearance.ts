import { color, tokens, type ColorRole, type ColorScheme } from '@trellis/design-tokens';

import type { ConditionMark } from './conditions';

/**
 * The condition mark, as shape and ink rather than as drawing.
 *
 * `garden/mark-appearance.ts` is the same module one tab over, and this follows
 * it for the same reason: a table of three states can be proved distinct and a
 * component cannot, so the shape that carries the state and the colour that
 * agrees with it live apart from whatever draws them.
 *
 * The captain asked for this shape by name on 11 September 2026: "have a list
 * of conditions and show a checkmark, and a x mark based on which conditions
 * your garden and environment meet with the plant. So at a glance the user
 * knows what is missing and what works." So the cross is a real third glyph
 * rather than an absent tick, because a row drawn with nothing in it says the
 * product forgot rather than that the garden fails.
 *
 * **Shape first and colour second**, which is the have-or-need mark's own rule
 * and the reason it is stated here rather than left to a hue: in direct sun the
 * outline is what survives, and a gardener with a red-green deficiency reads a
 * tick against a cross and never a green against a rust.
 *
 * The card's own colour is deliberately not here. A card coded by its status is
 * `Card`'s own `rule`, which the design system already draws down a card's
 * leading edge in the status hue, so a second table of status colours would be
 * this module answering a question `ui/onboarding.tsx` has already answered.
 */

/**
 * The three shapes a condition row is drawn as.
 *
 * `dashedBox` is the have-or-need mark's own third shape, taken across whole
 * rather than redrawn, because it answers the same question there: nobody has
 * said. Exactly one condition can reach it, which is what is in the container;
 * see `growingMediumMet` in `conditions.ts`.
 *
 * It is not exported, because the table under it is what a drawing reads and the
 * union is the vocabulary that table is written in: a caller narrowing on the
 * type rather than on the table would be a second reading of one answer.
 */
type ConditionShape = 'tick' | 'cross' | 'dashedBox';

/** What each mark is drawn as. */
export const CONDITION_SHAPE = {
  met: 'tick',
  unmet: 'cross',
  not_said: 'dashedBox',
} as const satisfies Readonly<Record<ConditionMark, ConditionShape>>;

/**
 * What colour the condition's own name is written in beside its shape.
 *
 * The same three status hues the card itself is coded by, so a card crossed on
 * two rows and a card crossed on none read as the same kind of thing at arm's
 * length. The row nobody has answered steps down the reading ink instead, which
 * is `MARK_LABEL_ROLE`'s own answer to the same question.
 */
export const CONDITION_INK: Readonly<Record<ConditionMark, ColorRole>> = {
  met: 'status.growth.ink',
  unmet: 'status.late.ink',
  not_said: 'text.muted',
};

/**
 * The side of the square a condition's shape is drawn in.
 *
 * `icon.size.sm` is the inline mark beside text, which `foundations-iconography`
 * names as a floor rather than a size to judge against the words, and it is the
 * step the have-or-need mark already draws at. All three shapes take it, so a
 * row's words never move when its answer changes.
 */
export const CONDITION_SHAPE_SIZE = tokens.icon.size.sm;

/**
 * How far the condition's own name stands off the shape that answers it.
 *
 * Closer than any spacing step, deliberately: `space.xs` is the step under the
 * shape and it reads as two things side by side rather than as one answered row,
 * which is what an eight-mark wrap needs to be scannable. It is the same
 * argument `SHAPE_TO_WORD_GAP` was written with and the figure has not moved;
 * what moved is where it lives, because the drawing spends it and the grid's own
 * arithmetic has to know what a mark costs.
 */
export const CONDITION_SHAPE_TO_WORD_GAP = 6;

/**
 * How far one mark stands off the next along a row of them.
 *
 * One spacing step, which is more than the gap inside a mark by design: the
 * shape and its word are one answer and two answers beside each other are two.
 * Read here rather than at the drawing for the reason above, since the grid
 * decides how many columns fit by asking how wide two marks and this gap are.
 */
export const CONDITION_MARK_GAP = tokens.space.sm;

/** The outline of the one shape that is a box rather than a glyph. */
export interface ConditionBoxStyle {
  readonly borderColor: string;
  readonly borderRadius: number;
  readonly borderStyle: 'dashed';
  readonly borderWidth: number;
  readonly height: number;
  readonly width: number;
}

/**
 * The dashed square a row nobody has answered is drawn as.
 *
 * @param scheme - The palette the card is drawn in.
 * @returns The square, its weight, its corner and its dash.
 */
export function conditionBoxStyle(scheme: ColorScheme): ConditionBoxStyle {
  return {
    borderColor: color('action.outline', scheme),
    borderRadius: tokens.radius.xs,
    borderStyle: 'dashed',
    borderWidth: tokens.border.meaningful,
    height: CONDITION_SHAPE_SIZE,
    width: CONDITION_SHAPE_SIZE,
  };
}
