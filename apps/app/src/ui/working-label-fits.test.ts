import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { drawnTextWidth, type TextStep } from '../layout/text-advance';
import { FLOOR } from '../layout/widths.test-helper';
import { containerWidth } from '../layout/width';
import { TRYING_YOUR_GARDEN_AGAIN } from '../garden/copy';
import {
  ADDING_THIS_SPACE,
  FINDING_YOU,
  LOOKING,
  PLANTING_IT,
  PLANTING_YOUR_GARDEN,
} from '../onboarding/copy';
import { WORDS_BY_KIND } from '../removal/copy';
import { SIGNING_YOU_OUT } from '../you/copy';
import { roomForAWorkingLabel } from './working-mark';

/**
 * Every working label this file can answer for fits the narrowest control it is
 * drawn in, with the mark beside it.
 *
 * The captain played the working controls on 5 September 2026 and read the pips
 * as the label being cut short. Nothing is cut short and nothing ever was, which
 * is what this measures: a working label reads as an ellipsis rather than being
 * one, because nine of the eleven this product draws already end in three dots,
 * which are six of its eight distinct strings, and the pips stood hard against
 * them. `WORKING_MARK` in `./controls` is the answer, and the answer is only
 * safe while every label really does fit beside a mark standing at the far end
 * of the control.
 *
 * It is measured against the real face rather than counted in characters, which
 * is the rule `garden/rows.test.ts` and `day/kicker-length.test.ts` already
 * keep: a character count cannot tell `mm` from `il`, and `Taking it out...` and
 * `Signing you out` are the same length in characters and 3dp apart on the
 * glass.
 */

/**
 * The room a control leaves its label at the narrowest window the app supports.
 *
 * The window less both gutters is the container every screen draws in, and a
 * control fills it, so what is left for the words is that less the control's own
 * boundary and inset at each end. Neither figure is read from `./controls`:
 * both are written here to match it, because a test that imports the figure it
 * is checking cannot fail on that figure. What that costs is that an inset or a
 * boundary moving over there will not carry these with it, so this file has to
 * be read against that one whenever either moves. As they stand today, every
 * one of the three controls insets by `space.md`, the primary draws no
 * boundary, and the choice and the outlined control both draw
 * `border.meaningful`.
 *
 * @param border - The control's own boundary width, in dp.
 * @returns The room between its two insets, in dp.
 */
function innerRoom(border: number): number {
  return containerWidth(FLOOR) - 2 * border - 2 * tokens.space.md;
}

/**
 * What the ruled card spends across its own width before a control inside it
 * starts, in dp.
 *
 * The sum of the three terms `failed` in `ui/statements.tsx` really states:
 * `border.heavy` down the ruled side, `border.hairline` down the other, and
 * `space.md` of padding at each end. Written as that sum rather than as a figure
 * so the row below moves the day any of them does, and read off the card's own
 * style object rather than off the drawing it was taken from.
 */
const RULED_CARD_SPEND = tokens.border.heavy + tokens.border.hairline + 2 * tokens.space.md;

/** One working label, and the control the product draws it on. */
interface WorkingLabel {
  /** The words, taken from the module that writes them. */
  readonly label: string;
  /** Which control draws it, for the failure message. */
  readonly control: string;
  /** The step of the type scale that control's label takes. */
  readonly step: TextStep;
  /** How much room its control leaves it at the floor, in dp. */
  readonly room: number;
}

/**
 * Every label a control in this product can be drawing while it works.
 *
 * Read off the modules that write them rather than restated here, so a verb
 * reworded anywhere is measured on the day it changes. The removal labels are
 * taken off the record's own values, so a fifth thing a gardener can take out is
 * covered without this file being touched.
 *
 * The Google control is deliberately absent, and it is the one working label
 * this file cannot answer for: `SIGNING_YOU_IN` is drawn in Google Sans at
 * Google's own 16.8, which is not a step of this system's type scale at all, so
 * `drawnTextWidth` has no advances for the face and could only guess. What holds
 * that control instead is its own box: `ui/google-button.test.tsx` measures it
 * against Google's published specification, and its height is a floor rather
 * than a height, so the label wraps rather than being cut whatever it says.
 */
const WORKING_LABELS: readonly WorkingLabel[] = [
  // The primary, which is the four verbs the two onboarding flows end on and the
  // two the place question runs through. No boundary: an ink fill has no
  // outline to pay for.
  ...[FINDING_YOU, LOOKING, PLANTING_YOUR_GARDEN, ADDING_THIS_SPACE, PLANTING_IT].map((label) => ({
    label,
    control: 'PrimaryButton',
    step: 'titleMedium' as const,
    room: roomForAWorkingLabel(innerRoom(0)),
  })),
  // The choice, which is the confirmation's own act while the write is in the
  // air. Its boundary is `border.meaningful`, and the selected drawing that
  // thickens it to `border.heavy` is never mid-act: nothing in the product
  // draws a choice that is marked and working at once.
  ...Object.values(WORDS_BY_KIND).map((words) => ({
    label: words.working,
    control: 'ChoiceButton',
    step: 'titleMedium' as const,
    room: roomForAWorkingLabel(innerRoom(tokens.border.meaningful)),
  })),
  // The same control on the garden that could not be read, asking again. It is
  // drawn inside the ruled card rather than across the block, so the card's own
  // boundaries and padding come off before its boundary and inset do.
  {
    label: TRYING_YOUR_GARDEN_AGAIN,
    control: 'ChoiceButton',
    step: 'titleMedium' as const,
    room: roomForAWorkingLabel(innerRoom(tokens.border.meaningful) - RULED_CARD_SPEND),
  },
  // The outlined control, which is the Account screen signing the gardener out.
  // The same boundary as the choice and a step smaller, which is what the scale
  // names for a secondary control's label.
  {
    label: SIGNING_YOU_OUT,
    control: 'OutlineButton',
    step: 'titleSmall',
    room: roomForAWorkingLabel(innerRoom(tokens.border.meaningful)),
  },
];

describe('a working label', () => {
  it.each(WORKING_LABELS)('fits its $control at the narrowest window: $label', (working) => {
    expect(drawnTextWidth(working.label, working.step)).toBeLessThanOrEqual(working.room);
  });

  /**
   * The longest one, named so a reader does not have to work it out.
   *
   * `Taking it out...` on the confirmation's own act, which is the widest of the
   * ten at 105.08dp against the 224dp its control leaves it, so it spends under
   * half the room it has. `Signing you out` is 102.21dp and is the one behind
   * it. Both figures are the drawn width in the pinned face at the 360dp floor,
   * re-measured by this test rather than trusted.
   */
  it('spends under half the room it is given, even at its longest', () => {
    const widest = WORKING_LABELS.reduce((longest, working) =>
      drawnTextWidth(working.label, working.step) > drawnTextWidth(longest.label, longest.step)
        ? working
        : longest,
    );
    expect(widest.label).toBe(WORDS_BY_KIND.container.working);
    expect(drawnTextWidth(widest.label, widest.step)).toBeCloseTo(105.08, 2);
    expect(widest.room).toBe(224);
  });
});
