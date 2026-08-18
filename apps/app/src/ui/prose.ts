import { tokens } from '@trellis/design-tokens';
import type { TextStyle } from 'react-native';

/**
 * The one cap left in the product, and it is on the words.
 *
 * `foundations-screen-size.html` makes running prose the single exception to a
 * container filling the width it is given: a line a reader has to track back to
 * the start of is the one thing an unbounded width makes worse. So a run of
 * body text stops at `layout.proseMeasureMax`, which is `layout.maxMeasureChars`
 * at 62 spent at `bodyLarge`.
 *
 * **It is a `maxWidth` on the paragraph and on nothing else.** A card fills and
 * the sentence inside it stops at the measure: the card's boundary, its status
 * rule, its controls and its marks all take the full width and the words do
 * not. What the prose leaves over is the container's own surface, never bare
 * ground. A cap put on the block instead of on the paragraph is the defect this
 * reverses.
 *
 * **What a run is.** A paragraph of the product's own copy that can reach more
 * than one line at the measure and stands on its own: a task card body, an
 * instruction, what success looks like, a diary note, the sign-in promise, an
 * onboarding question's supporting prose, and the statements a surface makes
 * when it has nothing to hand over.
 *
 * **What it never reaches**, because none of these is a run and each is already
 * held by a cap of its own: a heading, a label, a kicker, a row, a control, a
 * figures table's cells, and the one-line caption under a drawing or beside a
 * space's name.
 *
 * Spread it into a text style rather than wrapping the element, so the cap
 * lands on the same object the type step does and a surface cannot draw the
 * paragraph without it.
 */
export const PROSE_MEASURE: Readonly<Pick<TextStyle, 'maxWidth'>> = {
  maxWidth: tokens.layout.proseMeasureMax,
};
