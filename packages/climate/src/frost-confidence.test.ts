import type { ClimateCell } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  frostDatesAreUntrustworthy,
  guardFrostDates,
  hardinessGapHalfZones,
} from './frost-confidence.js';
import {
  deriveFromRecording,
  publishedDayOfYear,
  VALIDATION_CASES,
  type PublishedNormals,
} from './validation-cases.test-helper.js';
import { halfZoneIndex } from './zone.js';

/**
 * The terrain guard, against the same seven locations the derivation was
 * validated at.
 *
 * Flagstaff is the regression: the derivation gives it a season 52 days longer
 * than the station records, every error in the direction that costs a gardener
 * their plants. The other six are the control. They were measured to be correct
 * in `docs/climate-validation.md`, so the guard has to leave them untouched,
 * and a test that only proved Flagstaff moved would not show that.
 */

/** The Flagstaff case, which is the only one the detector fires on. */
function caseFor(stationId: string): PublishedNormals {
  const found = VALIDATION_CASES.find((item) => item.published.stationId === stationId);
  if (found === undefined) throw new Error(`No validation case for ${stationId}.`);
  return found.published;
}

const FLAGSTAFF = caseFor('USW00003103');

/** A cell shaped like a real one, for the arithmetic the detector does on zones. */
function cellWithZones(official: string, derived: string): ClimateCell {
  return {
    cell_key: '35.14,-111.67',
    latitude: 35.14,
    longitude: -111.67,
    hardiness_zone: official,
    zone_source: 'usda_phzm',
    derived_hardiness_zone: derived,
    mean_annual_extreme_min_c: -16.1,
    last_spring_frost: { p10_day_of_year: 106, p50_day_of_year: 121, p90_day_of_year: 135 },
    first_autumn_frost: { p10_day_of_year: 273, p50_day_of_year: 288, p90_day_of_year: 309 },
    growing_season_days: 167,
    soil_temp_10c_day_of_year: null,
    source_note: 'A cell built for this test.',
    computed_at: '2026-08-09T00:00:00.000Z',
  };
}

describe('halfZoneIndex', () => {
  it('is the exact inverse of the zone the derivation writes', () => {
    // Zone 1a is index 0 and every half-zone above it counts up by one, so
    // subtracting two indices gives the gap in half-zones directly.
    expect(halfZoneIndex('1a')).toBe(0);
    expect(halfZoneIndex('1b')).toBe(1);
    expect(halfZoneIndex('5a')).toBe(8);
    expect(halfZoneIndex('6a')).toBe(10);
    expect(halfZoneIndex('7a')).toBe(12);
    expect(halfZoneIndex('13b')).toBe(25);
  });

  it('refuses a label the map does not define rather than guessing an index', () => {
    expect(halfZoneIndex('5c')).toBeNull();
    expect(halfZoneIndex('14a')).toBeNull();
    expect(halfZoneIndex('0a')).toBeNull();
    expect(halfZoneIndex('5')).toBeNull();
    expect(halfZoneIndex('')).toBeNull();
  });
});

describe('the detector', () => {
  it('fires only once the two hardiness figures disagree by more than a half-zone', () => {
    // Flagstaff is 7a derived against 6a official: two half-zones, and 34 days
    // out on the last frost. Denver is 5b against 6a, one half-zone and inside
    // tolerance on every frost date.
    expect(frostDatesAreUntrustworthy(cellWithZones('6a', '7a'))).toBe(true);
    expect(frostDatesAreUntrustworthy(cellWithZones('6a', '5b'))).toBe(false);
    expect(frostDatesAreUntrustworthy(cellWithZones('6a', '6a'))).toBe(false);
  });

  it('fires whichever way round the disagreement runs', () => {
    // The grid runs warm in a mountain basin and cold over asphalt, so the sign
    // of the gap says which failure it is and not whether there is one.
    expect(hardinessGapHalfZones(cellWithZones('6a', '7a'))).toBe(2);
    expect(hardinessGapHalfZones(cellWithZones('7a', '6a'))).toBe(2);
    expect(frostDatesAreUntrustworthy(cellWithZones('7a', '6a'))).toBe(true);
  });

  it('says nothing where there is no official figure to compare against', () => {
    // Outside the published maps the cell carries one hardiness value, not two,
    // and one value cannot disagree with itself. A mountain garden there gets
    // no warning, which is a known limit rather than a silent pass.
    const derivedOnly: ClimateCell = {
      ...cellWithZones('7a', '7a'),
      zone_source: 'derived',
    };
    expect(hardinessGapHalfZones(derivedOnly)).toBeNull();
    expect(frostDatesAreUntrustworthy(derivedOnly)).toBe(false);
  });
});

describe('Flagstaff, the mountain location the derivation gets wrong', () => {
  it('has a season 52 days too long before the guard runs', async () => {
    // The defect this whole module exists for, pinned so it cannot quietly
    // change size underneath the fix.
    const cell = await deriveFromRecording(FLAGSTAFF);
    const freeze = FLAGSTAFF.freeze;
    if (freeze === null) throw new Error('Flagstaff must carry published freeze normals.');

    expect(cell.growing_season_days).toBe(167);
    expect(cell.growing_season_days - freeze.growingSeasonDays).toBe(52);
    // 34 days early into the frost in spring, 26 days late out of it in autumn.
    expect(publishedDayOfYear(freeze.lastSpringFreeze) - cell.last_spring_frost.p50_day_of_year) //
      .toBe(34);
    expect(
      cell.first_autumn_frost.p50_day_of_year - publishedDayOfYear(freeze.firstAutumnGroundFrost),
    ).toBe(26);
  });

  it('plants no earlier and harvests no later than the station once guarded', async () => {
    const { cell, warning } = guardFrostDates(await deriveFromRecording(FLAGSTAFF));
    const freeze = FLAGSTAFF.freeze;
    if (freeze === null) throw new Error('Flagstaff must carry published freeze normals.');

    expect(warning).not.toBeNull();

    // The whole band moves, because a tender crop is anchored on the ninetieth
    // percentile of the spring band and not on the median.
    expect(cell.last_spring_frost).toEqual({
      p10_day_of_year: 140, // 20 May
      p50_day_of_year: 155, // 04 Jun
      p90_day_of_year: 169, // 18 Jun
    });
    expect(cell.first_autumn_frost).toEqual({
      p10_day_of_year: 239, // 27 Aug
      p50_day_of_year: 254, // 11 Sep
      p90_day_of_year: 275, // 02 Oct
    });

    // Every remaining error is now the safe one. The gardener plants on or
    // after the station's own last freeze, expects frost on or before the
    // station's own first ground frost, and is promised no growing day the
    // station never saw.
    expect(cell.last_spring_frost.p50_day_of_year).toBeGreaterThanOrEqual(
      publishedDayOfYear(freeze.lastSpringFreeze),
    );
    expect(cell.first_autumn_frost.p50_day_of_year).toBeLessThanOrEqual(
      publishedDayOfYear(freeze.firstAutumnGroundFrost),
    );
    expect(cell.growing_season_days).toBe(99);
    expect(cell.growing_season_days).toBeLessThanOrEqual(freeze.growingSeasonDays);
  });

  it('tells the gardener in plain language what changed and why', async () => {
    const { warning } = guardFrostDates(await deriveFromRecording(FLAGSTAFF));
    if (warning === null) throw new Error('Flagstaff must carry a warning.');

    // Plain language is the requirement, so the test states it as one: the
    // gardener is told the dates are less certain and what was done about it,
    // and none of the machinery behind that reaches them.
    expect(warning).toContain('less certain');
    expect(warning).toContain('34 days');
    for (const jargon of ['zone', 'hardiness', 'reanalysis', 'grid', 'percentile', 'ERA5']) {
      expect(warning.toLowerCase()).not.toContain(jargon.toLowerCase());
    }
  });
});

describe('the five lowland locations and Phoenix, which the derivation gets right', () => {
  const controls = VALIDATION_CASES.filter(
    (item) => item.published.stationId !== FLAGSTAFF.stationId,
  );

  for (const { published } of controls) {
    it(`leaves ${published.stationName} exactly as derived`, async () => {
      const derived = await deriveFromRecording(published);
      const guarded = guardFrostDates(derived);

      expect(frostDatesAreUntrustworthy(derived)).toBe(false);
      expect(guarded.warning).toBeNull();
      // The same object, not merely an equal one: a control that came back
      // rebuilt would mean the guard had run and happened to change nothing.
      expect(guarded.cell).toBe(derived);
    });
  }

  it('covers every location the derivation was validated at', () => {
    expect(controls).toHaveLength(VALIDATION_CASES.length - 1);
    expect(controls.length).toBeGreaterThanOrEqual(6);
  });
});
