import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  minutesAWeekOf,
  type ClimateCell,
  type SpacePurpose,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { shortlistFor, type Shortlist, type SpaceFacts } from './shortlist';

/**
 * That a stated purpose still narrows the shortlist, which is what is left of
 * the rule after the sentence that spoke for it went.
 *
 * There were three left-off clauses until 13 September 2026 and the third read
 * `garden_spaces.purpose` to say "Left off because you said this bed is for
 * flowers". A gardener could last read it on 12 September 2026, on which day
 * the plant list stopped drawing a written reason at all and the Garden tab's
 * add-a-plant flow stopped passing the bed's stored answer, leaving the
 * sentence with no path to any glass. It went on 13 September 2026 with
 * `notWhatThisBedIsForLine`, the only thing that wrote it.
 *
 * **Nothing here covers the withdrawn sentence and this file does not prove the
 * withdrawal.** No assertion is made about what a left-off row on a narrowed
 * bed says, because every honest one would pin a sentence that is not settled:
 * a crop excluded by category now falls through to the clause saying the week
 * was full and this one came after the others, which is not why it was left
 * off, and what such a bed should be told instead is the captain's open
 * question rather than a test's to answer.
 *
 * **What is left is the narrowing, and this is where it really fires.**
 * `shortlistFor` is handed a `food` bed directly, over the real curated
 * catalogue, because both callers in the product pass `trying_it` and so no
 * other test in this repository stands where a purpose excludes anything. It
 * bites against retiring `eligibleFor`: a bed answered `food` is narrowed, and
 * a flower is left off it.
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
});
