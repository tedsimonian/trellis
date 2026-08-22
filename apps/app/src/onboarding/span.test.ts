import type { CropRecord } from '@trellis/crop-schema/pure';
import { differenceInDays, fromDayOfYear, type ClimateCell } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { goesInOn, seasonSpanFor, type SeasonSpan } from './span';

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

/**
 * The day the bars below are drawn on: mid-April, inside the spring window.
 *
 * The bar begins where the crop can next go in, so which day it is drawn on is
 * part of the answer. This is the day the simulator's own milestone run uses,
 * which is early enough in the season that every crop's spring window is either
 * open or still ahead of it.
 */
const AT = new Date(`${String(YEAR)}-04-15T00:00:00.000Z`);

/** A day late in the same season, when only a late sowing is left. */
const LATE = new Date(`${String(YEAR)}-08-13T00:00:00.000Z`);

/** The middle of the track, which is what "early" and "late" are read against. */
const HALF_THE_SEASON = 0.5;

/** Every curated record, by slug. */
const CATALOGUE: Readonly<Record<string, CropRecord>> = CROP_CATALOGUE;

/** One curated record, so a missing slug fails here rather than as undefined. */
function crop(slug: string): CropRecord {
  const record = CATALOGUE[slug];
  if (record === undefined) throw new Error(`No curated record for ${slug}.`);
  return record;
}

/** One crop's bar, so a record that cannot be dated fails here rather than as a nought. */
function spanOf(record: CropRecord, at: Date, climate: ClimateCell = CLIMATE): SeasonSpan {
  const span = seasonSpanFor(record, climate, at);
  if (span === null) throw new Error(`No bar for ${record.slug}.`);
  return span;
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
    expect(seasonSpanFor(undated, CLIMATE, AT)).toBeNull();
  });
});

describe('where the bar sits', () => {
  it('stays inside the track it is drawn on', () => {
    for (const record of Object.values(CATALOGUE)) {
      const span = seasonSpanFor(record, CLIMATE, AT);
      if (span === null) continue;
      expect(span.start).toBeGreaterThanOrEqual(0);
      expect(span.start).toBeLessThanOrEqual(1);
      expect(span.length).toBeGreaterThanOrEqual(0);
      expect(span.start + span.length).toBeLessThanOrEqual(1);
    }
  });

  it('runs longer for a crop that takes longer, in the same climate', () => {
    expect(spanOf(crop('cherry-tomato'), AT).length).toBeGreaterThan(
      spanOf(crop('radish'), AT).length,
    );
  });

  it('says so where a crop runs past the season rather than hiding it', () => {
    const long: CropRecord = {
      ...crop('radish'),
      sowing: { ...crop('radish').sowing, days_to_maturity: { min: 300, max: 400 } },
    };
    const span = spanOf(long, AT);
    expect(span.overruns).toBe(true);
    // And the bar is still inside the track, because the overrun is hatched
    // rather than drawn off the end of it.
    expect(span.start + span.length).toBeLessThanOrEqual(1);
  });

  it('begins where the crop can next go in rather than where the season opened', () => {
    // The captain settled it on 13 August 2026: the shortlist offers only what
    // can still be sown today, and the sentence over it names the month that
    // list starts in. A radish sown in August stands two thirds of the way
    // along the track, and a bar drawn at the left of it under the word August
    // would argue against the sentence it is there to make.
    const late = spanOf(crop('radish'), LATE);

    expect(spanOf(crop('radish'), AT).start).toBeLessThan(HALF_THE_SEASON);
    expect(late.start).toBeGreaterThan(HALF_THE_SEASON);
    // Still inside the track, and still finishing before the frost, which is
    // the whole reason the shortlist offered it in August at all.
    expect(late.start + late.length).toBeLessThanOrEqual(1);
    expect(late.overruns).toBe(false);
  });

  it('does not overrun a season the crop fits inside', () => {
    expect(spanOf(crop('radish'), AT).overruns).toBe(false);
  });

  it('moves with the climate rather than with the calendar', () => {
    const colder = {
      ...CLIMATE,
      growing_season_days: Math.round(CLIMATE.growing_season_days / 2),
    };
    expect(spanOf(crop('cherry-tomato'), AT, colder).length).toBeGreaterThan(
      spanOf(crop('cherry-tomato'), AT).length,
    );
  });
});
