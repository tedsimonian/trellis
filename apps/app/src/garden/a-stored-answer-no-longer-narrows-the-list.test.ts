import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  defaultUnitPreferences,
  SPACE_PURPOSE_VALUES,
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  type ClimateCell,
  type SpacePurpose,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { shortlistForSpace } from './add-planting';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * What a bed's own stored answer does to the list it is offered, which is
 * nothing.
 *
 * The captain played the space view on 11 September 2026 and ruled the question
 * out after a bed is described: "it is just an initial question asked to help
 * set up the space in the beginning, but does not need to affect the garden
 * after creation as the user can pick any plant they want to grow potentially".
 * Setting up had already stopped asking it on 5 September 2026, so the Garden
 * tab's add-a-plant flow was the last reader of a column nothing could write any
 * more: a bed described before that day went on being narrowed towards flowers
 * while the bed beside it was offered everything, and no screen anywhere said
 * why. `shortlistForSpace` passes `trying_it` for every bed now.
 *
 * That is the half nothing else measures. Every other claim about the shortlist
 * is made through `shortlistFor` directly, where the narrowing is still the
 * design system's published rule and the parameter is still there; what is
 * measured here is the caller, so every claim below runs the real
 * `shortlistForSpace` over the real curated catalogue and reads the list it
 * really returns.
 *
 * It bites against the one mutation that would undo the cut, which is passing
 * `input.space.purpose ?? 'trying_it'` back in: the first claim then fails
 * because the four beds stop agreeing, and the second because a bed answered
 * `flowers` stops being offered a radish.
 */

/** Every curated crop, which is what a narrowing would be computed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** The gardener's units, which only ever reach a sentence nothing here reads. */
const METRIC = defaultUnitPreferences('DE');

/** Today, in the middle of a season that rules nothing out. */
const TODAY = new Date('2027-05-20T00:00:00.000Z');

/** A cell with a long enough season that no crop is ruled out by the calendar. */
const CELL: ClimateCell = {
  cell_key: 'test',
  latitude: 45,
  longitude: -93,
  hardiness_zone: '5a',
  zone_source: 'derived',
  mean_annual_extreme_min_c: -28.8,
  last_spring_frost: { p10_day_of_year: 55, p50_day_of_year: 60, p90_day_of_year: 65 },
  first_autumn_frost: { p10_day_of_year: 355, p50_day_of_year: 360, p90_day_of_year: 365 },
  growing_season_days: 300,
  soil_temp_10c_day_of_year: 60,
  source_note: 'Inline test fixture.',
  computed_at: '2026-08-13T00:00:00.000Z',
};

/**
 * The list the add-a-plant flow offers for a bed carrying this answer.
 *
 * One deep, sunny bed on the longest week, so the place rules nothing out and
 * the stored answer is the only thing that could move the list.
 *
 * @param purpose - What the bed's own row holds, or nothing where it was never answered.
 * @returns The whole narrowing.
 */
function listFor(purpose: SpacePurpose | undefined) {
  return shortlistForSpace({
    space: gardenSpaceOf({
      id: 'space',
      // Spread rather than written, because a bed nobody answered holds no
      // value at all and `exactOptionalPropertyTypes` keeps those two apart.
      ...(purpose === undefined ? {} : { purpose }),
      sunHours: 8,
      containers: [{ id: 'bed', depthCm: 60 }],
    }),
    catalogue: CATALOGUE,
    climate: CELL,
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus,
    units: METRIC,
    today: TODAY,
  });
}

/** What a narrowing offered, as slugs, in the order it offered them. */
function offeredSlugs(purpose: SpacePurpose | undefined): readonly string[] {
  return listFor(purpose).offered.map((row) => row.crop.slug);
}

/** Whether this crop is one somebody grows to look at. */
function isOrnamental(crop: CropRecord): boolean {
  return crop.crop_category === 'flowering_annual' || crop.crop_category === 'ornamental';
}

/** Whether the run this reads is never lower than the value before it. */
function neverFalls(run: readonly number[]): boolean {
  return run.every((value, index) => index === 0 || value >= (run[index - 1] ?? value));
}

describe("a bed's own stored answer", () => {
  it('leaves every bed offered the same list in the same order', () => {
    const answered = SPACE_PURPOSE_VALUES.map((purpose) => offeredSlugs(purpose));
    const unanswered = offeredSlugs(undefined);

    // The list has to be worth comparing, or a rule that offered nothing at all
    // would satisfy the claim under it.
    expect(unanswered.length).toBeGreaterThan(1);
    for (const list of answered) expect(list).toStrictEqual(unanswered);
  });

  it('leaves a bed answered as being for flowers offered food as well', () => {
    const offered = listFor('flowers').offered.map((row) => row.crop);

    expect(offered.some((crop) => crop.slug === 'radish')).toBe(true);
    expect(offered.some(isOrnamental)).toBe(true);
  });

  it('leaves every bed offered the easiest crop first', () => {
    // What `trying_it` means is that no category is excluded and the easiest
    // crop leads, so this is the reading that says which order every bed now
    // gets rather than only that the four of them agree.
    for (const purpose of [...SPACE_PURPOSE_VALUES, undefined]) {
      const offered = listFor(purpose).offered.map((row) => row.crop);

      expect(offered.length).toBeGreaterThan(1);
      expect(neverFalls(offered.map((crop) => crop.difficulty))).toBe(true);
    }
  });
});
