import { tokens } from '@trellis/design-tokens';
import { WEEKLY_TIME_BUDGET_VALUES } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { drawnTextWidth } from '../layout/text-advance';
import { TIME_BUDGET_ANSWER } from '../onboarding/copy';
import { hourLabel } from '../you/copy';
import { CHOOSABLE_HOURS } from '../you/reach';
import { PICK_ROW_INSET } from './pick-row-inset';

/**
 * Every answer a pick sheet can draw, measured against the row it is drawn in.
 *
 * `ui/pick-sheet.tsx` states one row height and hands it to `getItemLayout`,
 * which is what lets the list open on the answer that stands. That figure is
 * exact only while every label fits one line: a label that wraps is taller than
 * the row's own minimum, and every offset after it is short by the difference,
 * so the list opens somewhere other than where it was asked to.
 *
 * Nothing in the drawing can catch that, because React Native measures after it
 * has laid out and the sheet has to know where the rows are before it draws
 * them. So it is measured here instead, in the real face, against the narrowest
 * width a container is ever drawn at.
 *
 * **It is a constraint on the words rather than on the sheet**, which is why the
 * sweep is over the callers' own vocabularies rather than over a fixture: a band
 * added to `data/enums/weekly_time_budget.yaml` is measured here on the day its
 * words are written, and a wording that will not fit is named rather than
 * quietly breaking the scroll offsets.
 */

/**
 * How much width a label really gets, in dp, at the narrowest a sheet is drawn.
 *
 * `layout.containerMin` is the floor `ui/block.tsx` holds every container to.
 * The sheet spends `space.md` at each edge, the row spends `PICK_ROW_INSET` at
 * each edge, and the row's own `space.sm` gap and the `icon.size.md` tick stand
 * after the words.
 *
 * The row's own figure is read from the module that holds it rather than
 * restated here, and this is where that parts from `working-label-fits.test.ts`
 * beside it: that file asserts a control's own inset, so importing it would be
 * restating the thing under test, and this one asserts that a set of words fits
 * a track the inset only partly decides, so reading it is deriving the track
 * from its source of truth. Restating it is what left this guard twelve dp more
 * generous than the sheet it speaks for when the inset moved on 5 September
 * 2026, with no label yet wide enough to expose it.
 *
 * The tick is drawn on the answer that stands and on no other row, so this is
 * the room that row gets rather than the room every row gets. It is measured for
 * every label all the same, because any answer can be the one that stands, and a
 * label that wraps only once it is chosen is the same broken offset.
 */
const LABEL_TRACK_DP =
  tokens.layout.containerMin -
  2 * tokens.space.md -
  2 * PICK_ROW_INSET -
  tokens.space.sm -
  tokens.icon.size.md;

/** Every label the two sheets in the product can hand a row. */
const LABELS: readonly (readonly [string, readonly string[]])[] = [
  ['the weekly time budget', WEEKLY_TIME_BUDGET_VALUES.map((band) => TIME_BUDGET_ANSWER[band])],
  ['the hour the daily message arrives', CHOOSABLE_HOURS.map((hour) => hourLabel(hour))],
];

describe.each(LABELS)('%s', (_subject, labels) => {
  it('draws every answer inside the one row the list measures it at', () => {
    // The labels that do not fit rather than the first one, so a wording change
    // that breaks two of them is reported as two.
    const tooWide = labels.filter((label) => drawnTextWidth(label, 'titleMedium') > LABEL_TRACK_DP);

    expect(tooWide).toStrictEqual([]);
  });
});
