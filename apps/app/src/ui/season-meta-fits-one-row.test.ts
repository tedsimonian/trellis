import { WEEKLY_RELEASE_CAP_BY_TIME_BUDGET } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { drawnTextWidth } from '../layout/text-advance';
import { containerWidth } from '../layout/width';
import { FLOOR } from '../layout/widths.test-helper';
import { seasonMeta } from '../season/copy';

/**
 * Every line the season sheet's head can write, measured against the row it is
 * drawn in.
 *
 * `ui/season-sheet.tsx` draws the meta line in a `Text` with no `numberOfLines`,
 * which is right: truncating a figure would be worse than wrapping one. So a
 * line that does not fit gains a second row, the head grows under the title, and
 * everything on the sheet moves down. Nothing in the drawing can catch that,
 * because React Native measures after it has laid out, and nothing had ever
 * measured this line at all: the head was lengthened on 5 September 2026 and
 * `Zone 5a · nine more weeks of growing · 12 things left` measured 352.88dp
 * against a 329.00dp track on the captain's own folded panel, with no test
 * anywhere to say so.
 *
 * **It is a constraint on the words rather than on the sheet**, which is the
 * same reason `every-pick-sheet-label-fits-one-row.test.ts` beside it sweeps its
 * callers' own vocabularies: the answer to a line that will not fit is a shorter
 * line or a dropped segment, and both are decisions somebody has to make rather
 * than a drawing that quietly reflows.
 */

/**
 * How much width the meta line really gets, in dp, at the narrowest window the
 * app supports.
 *
 * The sheet's frame is the window less the rail, which is nought below
 * `layout.bandMediumFrom`; `ui/block.tsx` fills that; and `styles.head` in
 * `ui/season-sheet.tsx` spends `layout.screenGutter` at each end of it. That is
 * exactly the container rule `layout/width.ts` already states, so it is read
 * from there rather than restated: 320.00dp here, 329.00dp on the captain's own
 * 369dp folded panel, and 372.00dp on the reference phone. The floor is what is
 * asserted, because a line that fits there fits every panel above it.
 */
const META_TRACK_DP = containerWidth(FLOOR);

/**
 * Days in one week, for turning the longest a growing season can be into the
 * weeks the release cap is counted over.
 */
const DAYS_PER_WEEK = 7;

/**
 * The longest a growing season can be, in days, which is a whole leap year.
 *
 * `growing_season_days` is the gap between the two median frost dates, so a cell
 * with no frost in it states the year itself, and `seasonPosition` holds the
 * figure it answers to that. It is the ceiling on the first half of the line.
 */
const LONGEST_SEASON_DAYS = 366;

/**
 * The most work the sheet can ever be asked to count, in jobs.
 *
 * `rejectForVolume` releases at most the gardener's own weekly cap however large
 * the garden is, the widest of the five bands is the ceiling on that, and a plan
 * reaches at most a year from the day it opens. It is the ceiling on the second
 * half of the line, and it is read off the band table rather than guessed so a
 * band added to `data/enums/weekly_time_budget.yaml` widens this sweep on the
 * day its cap is written.
 */
const MOST_JOBS_A_SEASON_CAN_HOLD =
  Math.max(...Object.values(WEEKLY_RELEASE_CAP_BY_TIME_BUDGET)) *
  Math.ceil(LONGEST_SEASON_DAYS / DAYS_PER_WEEK);

/** Every line `seasonMeta` can be asked to write, over both of its figures. */
function everyMetaLine(): readonly string[] {
  const lines: string[] = [];
  for (let days = 0; days <= LONGEST_SEASON_DAYS; days += 1) {
    for (let left = 0; left <= MOST_JOBS_A_SEASON_CAN_HOLD; left += 1) {
      lines.push(seasonMeta(days, left));
    }
  }
  return lines;
}

describe('the season sheet’s meta line', () => {
  it('draws every line it can write on one row at the narrowest supported width', () => {
    // The lines that do not fit rather than the first one, so a wording change
    // that breaks a whole rung of the ladder is reported as that rung.
    const wrapped = everyMetaLine().filter(
      (line) => drawnTextWidth(line, 'bodyMedium') > META_TRACK_DP,
    );

    expect([...new Set(wrapped)]).toStrictEqual([]);
  });

  it('measures the widest line it can write with room left over', () => {
    // Named so the headroom is a figure somebody has to change rather than one
    // that quietly runs out. `seven` is the widest number word and the widest
    // count of jobs the cap allows is three digits, so this is the whole space's
    // own worst case and not an example chosen from it.
    const widest = 'seven more growing weeks · seven things left';

    expect(seasonMeta(49, 7)).toBe(widest);
    expect(drawnTextWidth(widest, 'bodyMedium')).toBeCloseTo(303.31, 2);
    expect(META_TRACK_DP).toBe(320);
  });
});
