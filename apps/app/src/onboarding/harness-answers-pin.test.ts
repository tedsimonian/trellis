import { describe, expect, it } from 'vitest';

import { SEEDED_DAY } from '../garden/harness-garden';

import { SEEDED_ANSWERS, SEEDED_PICKS, SEEDED_TODAY, pickedOn } from './harness-answers';

/**
 * That the seeded onboarding answers are picked against the day the screens
 * behind them are drawn on, and against no other day.
 *
 * `harness-answers.ts` read `now()` from `clock.ts` until 5 September 2026,
 * which is the raw wall clock, while `use-clock.harness.ts` draws every
 * onboarding surface at `SEEDED_CLOCK`. The two agreed only for as long as the
 * calendar let them: the seeded bed offers `radish` and nothing else from
 * 20 August 2026 to 30 August and nothing at all from 4 September, so on the
 * morning of 4 September `onboarding-shortlist` drew its empty-handed foot and
 * `onboarding-plants` lost its whole `Already ticked` group, with nothing in
 * the app having changed. It cost a whole freeze.
 *
 * So this holds three things rather than one: that the day is the pinned one,
 * that the picks really move with the day, and that the pinned day is a day the
 * bed offers something on. The first alone would pass over a pin nothing read,
 * and the first two alone would pass over a pin on a day with an empty
 * shortlist, which is the picture the defect produced.
 *
 * It is the shape `garden/harness-clock-pin.test.ts` is in, one directory over.
 */

/**
 * How far past the pinned day the sweep below looks.
 *
 * A month, so it reaches 4 September 2026, which is the day the seeded bed
 * stopped offering anything and the day the wall clock took the ticks away.
 */
const SWEEP_DAYS = 31;

/**
 * A day of the sweep, at the start of it.
 *
 * @param after - How many days past the pinned one.
 * @returns That day.
 */
function dayAfterThePin(after: number): Date {
  const day = new Date(SEEDED_TODAY);
  day.setUTCDate(day.getUTCDate() + after);
  return day;
}

describe('the day the seeded onboarding answers are picked against', () => {
  it('is the day every onboarding surface is drawn on', () => {
    // Read as the UTC instant rather than back through `deviceDateOf`, because
    // this is the start of that day and a device behind UTC reads that instant
    // as the evening of the day before. `SEEDED_CLOCK` is built from local
    // calendar fields, so the day it names is `SEEDED_DAY` in every zone, which
    // is what `garden/harness-clock-pin.test.ts` holds.
    expect(SEEDED_TODAY.toISOString()).toBe(`${SEEDED_DAY}T00:00:00.000Z`);
  });

  it('is a day the seeded bed offers something on, so the ticks are really there', () => {
    // `scenario-plant-list.html` heads its first group `Already ticked`, and
    // `scenario-onboarding.html` draws step 7 with a row marked. Neither is a
    // picture of an empty shortlist.
    expect(pickedOn(SEEDED_TODAY).length).toBeGreaterThan(0);
    expect(pickedOn(SEEDED_TODAY).length).toBeLessThanOrEqual(SEEDED_PICKS);
  });

  it('is what the answers the screens open on really carry', () => {
    expect(SEEDED_ANSWERS.picks).toStrictEqual(pickedOn(SEEDED_TODAY));
  });

  it('is load bearing, because the picks move with the day', () => {
    const pinned = pickedOn(SEEDED_TODAY).join();
    const swept = Array.from({ length: SWEEP_DAYS }, (_, after) =>
      pickedOn(dayAfterThePin(after)).join(),
    );

    // A pin on a derivation that answered the same thing every day would be a
    // pin holding nothing up, and this whole file would pass over the defect it
    // was written for. Which day of the month differs is deliberately not
    // asserted, because that is a fact about the curated catalogue rather than
    // about this pin.
    expect(swept.some((picks) => picks !== pinned)).toBe(true);
  });
});
