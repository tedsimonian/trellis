import type { CropRecord } from '@trellis/crop-schema/pure';
import { differenceInDays, fromDayOfYear } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { goesInOn, seasonSpanFor } from './span';

/**
 * The bar under a crop on the shortlist.
 *
 * The sentence beside the list claims "every bar fits inside your season", so
 * the bar has to be the argument rather than a decoration. These hold it to
 * that: both ends derived, nothing estimated, and a crop the record cannot date
 * drawing no bar at all rather than a guessed one.
 */

/** The cell the seeded season was derived for, which is a real derived cell. */
const CLIMATE = loadSeason().climate;

/** The season being drawn, which is the seeded season's own year. */
const YEAR = 2027;

/** Every curated record, by slug. */
const CATALOGUE: Readonly<Record<string, CropRecord>> = CROP_CATALOGUE;

/** One curated record, so a missing slug fails here rather than as undefined. */
function crop(slug: string): CropRecord {
  const record = CATALOGUE[slug];
  if (record === undefined) throw new Error(`No curated record for ${slug}.`);
  return record;
}

describe('the day a crop can go in', () => {
  it('is derived from the record own offset rather than from a constant', () => {
    const radish = crop('radish');
    const day = goesInOn(radish, CLIMATE, YEAR);
    expect(day).not.toBeNull();
    // The offset is weeks relative to the last frost, so the day it names has to
    // move with the frost date and not sit on it.
    const frost = fromDayOfYear(YEAR, CLIMATE.last_spring_frost.p50_day_of_year);
    const offset = radish.sowing.sow_outdoor_weeks_relative_to_last_frost;
    expect(offset).toBeDefined();
    expect(differenceInDays(frost, day ?? frost)).not.toBe(0);
  });

  it('dates every curated crop, or says plainly that it cannot', () => {
    for (const record of Object.values(CATALOGUE)) {
      const day = goesInOn(record, CLIMATE, YEAR);
      expect(day === null || day instanceof Date).toBe(true);
    }
  });

  it('reads a transplanted crop off the day it is set out', () => {
    // A crop with no outdoor sowing offset is dated by its transplant offset,
    // which is the same anchor read from the other field.
    const transplanted = Object.values(CATALOGUE).filter(
      (record) =>
        record.sowing.sow_outdoor_weeks_relative_to_last_frost === undefined &&
        record.sowing.transplant_weeks_relative_to_last_frost !== undefined,
    );
    for (const record of transplanted) {
      expect(goesInOn(record, CLIMATE, YEAR)).not.toBeNull();
    }
  });

  it('dates nothing it has no offset for', () => {
    const undated: CropRecord = {
      ...crop('radish'),
      sowing: {
        ...crop('radish').sowing,
        sow_outdoor_weeks_relative_to_last_frost: undefined,
        transplant_weeks_relative_to_last_frost: undefined,
      },
    };
    expect(goesInOn(undated, CLIMATE, YEAR)).toBeNull();
    expect(seasonSpanFor(undated, CLIMATE, YEAR)).toBeNull();
  });
});

describe('where the bar sits', () => {
  it('stays inside the track it is drawn on', () => {
    for (const record of Object.values(CATALOGUE)) {
      const span = seasonSpanFor(record, CLIMATE, YEAR);
      if (span === null) continue;
      expect(span.start).toBeGreaterThanOrEqual(0);
      expect(span.start).toBeLessThanOrEqual(1);
      expect(span.length).toBeGreaterThanOrEqual(0);
      expect(span.start + span.length).toBeLessThanOrEqual(1);
    }
  });

  it('runs longer for a crop that takes longer, in the same climate', () => {
    const quick = seasonSpanFor(crop('radish'), CLIMATE, YEAR);
    const slow = seasonSpanFor(crop('cherry-tomato'), CLIMATE, YEAR);
    expect(slow?.length ?? 0).toBeGreaterThan(quick?.length ?? 0);
  });

  it('says so where a crop runs past the season rather than hiding it', () => {
    const long: CropRecord = {
      ...crop('radish'),
      sowing: { ...crop('radish').sowing, days_to_maturity: { min: 300, max: 400 } },
    };
    const span = seasonSpanFor(long, CLIMATE, YEAR);
    expect(span?.overruns).toBe(true);
    // And the bar is still inside the track, because the overrun is hatched
    // rather than drawn off the end of it.
    expect((span?.start ?? 0) + (span?.length ?? 0)).toBeLessThanOrEqual(1);
  });

  it('does not overrun a season the crop fits inside', () => {
    expect(seasonSpanFor(crop('radish'), CLIMATE, YEAR)?.overruns).toBe(false);
  });

  it('moves with the climate rather than with the calendar', () => {
    const colder = {
      ...CLIMATE,
      growing_season_days: Math.round(CLIMATE.growing_season_days / 2),
    };
    const here = seasonSpanFor(crop('cherry-tomato'), CLIMATE, YEAR);
    const shorter = seasonSpanFor(crop('cherry-tomato'), colder, YEAR);
    expect(shorter?.length ?? 0).toBeGreaterThan(here?.length ?? 0);
  });
});
