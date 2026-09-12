import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type ClimateCell,
  type SpacePurpose,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { shortlistForSpace } from './add-planting';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * What a bed's own stored answer still does, on the one flow that reads it.
 *
 * Setting up stopped asking what a bed is for on the captain's playtest of
 * 5 September 2026 and passes a literal `trying_it`, which excludes no category
 * and orders the easiest crop first, so setting up's own shipped list did not
 * move. The Garden tab's add-a-plant flow is the other caller and it passes
 * `input.space.purpose ?? 'trying_it'`, so a bed answered on its own settings is
 * offered a narrowed list when its owner adds a plant to it.
 *
 * That is the half nothing measured. Every other claim about the shortlist is
 * made through `shortlistFor` directly, and what was nearly lost here is the
 * caller rather than the rule, so every claim below runs the real
 * `shortlistForSpace` over the real curated catalogue and reads the list it
 * really returns.
 */

/** Every curated crop, which is what the narrowing is computed from. */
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
 * the answer is the only thing that can move the list.
 *
 * @param purpose - What the bed's own settings hold.
 * @returns The whole narrowing.
 */
function listFor(purpose: SpacePurpose) {
  return shortlistForSpace({
    space: gardenSpaceOf({
      id: 'space',
      purpose,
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
function offeredSlugs(purpose: SpacePurpose): readonly string[] {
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

describe('a bed answered as being for flowers', () => {
  it('is offered nothing but what a gardener grows to look at', () => {
    const offered = listFor('flowers').offered.map((row) => row.crop);

    // The list has to be worth narrowing, or a rule that offered nothing at all
    // would satisfy the claim under it.
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.every(isOrnamental)).toBe(true);
  });

  it('leaves the food it was offered without the answer on the long list instead', () => {
    // Nothing is taken off the screen by answering, which is the whole of what
    // `eligibleFor` does: a crop the bed suits is moved from the short list to
    // the long one, where it keeps a control of its own.
    const flowers = listFor('flowers');
    const named = new Set(
      [...flowers.offered, ...flowers.fits, ...flowers.struggles].map((row) => row.crop.slug),
    );

    expect(named.has('radish')).toBe(true);
    expect(flowers.offered.some((row) => row.crop.slug === 'radish')).toBe(false);
  });
});

describe('a bed answered as being for both', () => {
  it('is offered the quickest crops first, where a bed nobody answered gets the easiest', () => {
    const both = listFor('both').offered.map((row) => row.crop);
    const trying = listFor('trying_it').offered.map((row) => row.crop);

    expect(both.length).toBeGreaterThan(1);
    expect(neverFalls(both.map((crop) => crop.sowing.days_to_maturity.max))).toBe(true);
    expect(neverFalls(trying.map((crop) => crop.difficulty))).toBe(true);
  });

  it('therefore reads in a different order from the bed nobody answered', () => {
    // The two orderings share their keys and swap them, so this is the claim
    // that they really are swapped rather than that one of them is sorted.
    expect(offeredSlugs('both')).not.toStrictEqual(offeredSlugs('trying_it'));
  });
});
