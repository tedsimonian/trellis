import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { nextSowWindow, type SowWindow } from './dates.js';
import { MINNEAPOLIS, realCrops } from './fixtures.test-helper.js';
import { sowDirectFields } from './sowing-confidence.js';

/**
 * Which curated fields each sowing rests on.
 *
 * `validateCandidates` refuses a candidate citing a crop field the record marks
 * `low`, and the sowing rules cite the fields in this module, so between them
 * they decide whether a sowing task can exist for a crop at all. What that adds
 * up to for one crop on one day is `sowing-outlook.ts`, and its own test makes
 * those claims.
 *
 * These claims are made against the real curated records rather than invented
 * ones, because the whole point of the check is that it agrees with what the
 * catalogue actually says.
 */

/** The real curated catalogue, which is what the app carries too. */
let crops: ReadonlyMap<string, CropRecord>;

beforeAll(async () => {
  crops = await realCrops();
});

/** One curated record, by slug. */
function record(slug: string): CropRecord {
  const crop = crops.get(slug);
  if (crop === undefined) throw new Error(`The catalogue has no ${slug}.`);
  return crop;
}

/** The window a direct sowing of this crop would fall in on a day. */
function windowOn(slug: string, day: string): SowWindow {
  const crop = record(slug);
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) throw new Error(`${slug} states no outdoor sowing.`);
  const window = nextSowWindow(crop, MINNEAPOLIS, new Date(`${day}T00:00:00.000Z`), weeks);
  if (window === null) throw new Error(`${slug} has no sowing window left on ${day}.`);
  return window;
}

describe('the fields a sowing rests on', () => {
  it('leaves the two late-window fields off the curated band', () => {
    // 25 March 2027, inside the band spring onion's own offset opens.
    const spring = windowOn('spring-onion', '2027-03-25');

    expect(spring.countedBackFromFrost).toBe(false);
    expect(sowDirectFields(spring)).not.toContain('sowing.days_to_maturity');
    expect(sowDirectFields(spring)).not.toContain('sowing.late_sowing_habit');
  });

  it('adds them to a sowing counted back from the frost', () => {
    // 1 August 2027, inside the late window spring onion's own days to maturity
    // dates: 15 July to 5 August, counted back from the first autumn frost.
    const late = windowOn('spring-onion', '2027-08-01');

    expect(late.countedBackFromFrost).toBe(true);
    expect(sowDirectFields(late)).toContain('sowing.days_to_maturity');
    expect(sowDirectFields(late)).toContain('sowing.late_sowing_habit');
  });
});
