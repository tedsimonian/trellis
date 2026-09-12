import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  minutesAWeekOf,
  type ClimateCell,
  type SpacePurpose,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { crowdedOutLine, shortlistFullLine } from './copy';
import { shortlistFor, type Shortlist, type SpaceFacts } from './shortlist';

/**
 * What a crop left off a narrowed list is told, which is never what the bed is
 * for any more.
 *
 * There were three left-off clauses until 13 September 2026 and the third read
 * `garden_spaces.purpose` to say "Left off because you said this bed is for
 * flowers". A gardener could last read it on 12 September 2026, on which day
 * the plant list stopped drawing a written reason at all and the Garden tab's
 * add-a-plant flow stopped passing the bed's stored answer, leaving the
 * sentence with no path to any glass. It went with `notWhatThisBedIsForLine`,
 * the only thing that wrote it.
 *
 * **The narrowing itself did not go and this is what holds that apart.** Every
 * other claim about the shortlist is made at `trying_it`, which is what both
 * callers pass, so no test in this repository stands where the removed clause
 * used to fire. This one does: it hands `shortlistFor` a `food` bed directly,
 * over the real curated catalogue, which is the one arrangement that reached
 * the third clause. The claim under it is that every left-off row now takes one
 * of the two clauses `copy.ts` still writes, built here from `copy.ts` itself
 * rather than transcribed, so a reworded clause moves this test with it.
 *
 * It bites against putting the clause back: a flower on a bed answered `food`
 * takes neither of the two allowed clauses the moment a third one exists, and
 * the two readings above it refuse to let the claim go vacuous by holding that
 * the bed really is narrowed and that a flower really is left off it.
 */

/** Every curated crop, which is what the narrowing is computed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** A cell whose season is long enough that the calendar rules nothing out. */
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

/** A deep, sunny bed, so the place itself struggles nothing out. */
const GENEROUS: SpaceFacts = {
  exposure: 'outdoor',
  containers: [{ kind: 'raised_bed', depthCm: 60 }],
  sunHours: 8,
  climate: CELL,
  today: new Date('2027-01-02T00:00:00.000Z'),
};

/**
 * The whole narrowing for a bed carrying this answer.
 *
 * `shortlistFor` directly rather than through either caller, because neither
 * caller passes anything but `trying_it` and what is measured here is the rule
 * they both still hold.
 *
 * @param purpose - What the bed is answered as being for.
 * @returns The narrowing.
 */
function listFor(purpose: SpacePurpose): Shortlist {
  return shortlistFor({
    catalogue: CATALOGUE,
    facts: GENEROUS,
    purpose,
    minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus),
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  });
}

/** Whether this crop is one somebody grows to look at. */
function isOrnamental(crop: CropRecord): boolean {
  return crop.crop_category === 'flowering_annual' || crop.crop_category === 'ornamental';
}

/**
 * The two clauses `copy.ts` still writes for a crop this list left off.
 *
 * Built from the same functions the module builds them from, so this list is
 * the copy rather than a copy of it.
 *
 * @param list - The narrowing the rows were read off.
 * @returns Every clause a left-off row may carry.
 */
function clausesStillWritten(list: Shortlist): readonly string[] {
  return [
    shortlistFullLine(list.size),
    ...list.offered.map((row) => crowdedOutLine(row.crop.common_name.toLowerCase())),
  ];
}

/** Every row that fits this bed and was not offered, which is what carries a left-off clause. */
function leftOff(list: Shortlist) {
  const offered = new Set(list.offered.map((row) => row.crop.slug));
  return list.fits.filter((row) => !offered.has(row.crop.slug));
}

describe('a row left off a bed answered for food', () => {
  it('is left off a list a stated purpose really narrowed', () => {
    const food = listFor('food');

    // Both readings keep the claim below from passing on an empty arrangement:
    // the first says the narrowing ran, the second says it left a flower off.
    expect(food.offered.length).toBeGreaterThan(0);
    expect(food.offered.some((row) => isOrnamental(row.crop))).toBe(false);
    expect(leftOff(food).some((row) => isOrnamental(row.crop))).toBe(true);
  });

  it('takes one of the two clauses this product still writes', () => {
    const food = listFor('food');
    const allowed = clausesStillWritten(food);

    for (const row of leftOff(food)) {
      expect(allowed.some((clause) => row.reason.includes(clause))).toBe(true);
    }
  });
});
