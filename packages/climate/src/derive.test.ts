import { AUTUMN_FROST_SAFETY_MARGIN_DAYS } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { climateCellKey, roundCoordinate } from './cell.js';
import { deriveClimateCell, percentile, type ArchiveDay } from './derive.js';
import { deriveHardinessZone } from './zone.js';

/** Days in a non-leap year, for building a synthetic archive. */
const DAYS_IN_YEAR = 365;

/**
 * Builds one synthetic year whose only frost days are the ones named.
 *
 * A synthetic archive rather than a recorded one, because the point is to check
 * that the derivation counts what it is given. Whether the recorded archive is
 * right is a question about ERA5-Land and not about this code.
 */
function syntheticYear(year: number, springFrostDay: number, autumnFrostDay: number): ArchiveDay[] {
  const days: ArchiveDay[] = [];
  for (let doy = 1; doy <= DAYS_IN_YEAR; doy += 1) {
    const date = new Date(Date.UTC(year, 0, doy));
    const isFrost = doy <= springFrostDay || doy >= autumnFrostDay;
    days.push({
      date: date.toISOString().slice(0, 10),
      temperatureMinC: isFrost ? -2 : 8,
      soilTemperatureC: doy >= springFrostDay + 5 ? 12 : 4,
    });
  }
  return days;
}

const INPUT = {
  latitude: 44.98,
  longitude: -93.26,
  sourceNote: 'Synthetic archive built by the test.',
  computedAt: '2026-08-07T00:00:00.000Z',
};

describe('the cell key', () => {
  it('rounds to the shared grid so neighbours share one cell', () => {
    expect(climateCellKey(44.9778, -93.265)).toBe('44.98,-93.26');
    expect(climateCellKey(44.9812, -93.2601)).toBe('44.98,-93.26');
  });

  it('rounds a coordinate on its own the same way', () => {
    expect(roundCoordinate(-93.26499)).toBe(-93.26);
  });
});

describe('the hardiness zone', () => {
  it('reproduces the USDA half-zone boundaries', () => {
    // Zone 5a is -20 F to -15 F, which is -28.9 C to -26.1 C.
    expect(deriveHardinessZone(-28.8)).toBe('5a');
    expect(deriveHardinessZone(-26.2)).toBe('5a');
    expect(deriveHardinessZone(-26.0)).toBe('5b');
    // Zone 1a is -60 F to -55 F, which starts at -51.1 C.
    expect(deriveHardinessZone(-51.1)).toBe('1a');
  });

  it('clamps rather than inventing a zone outside the map', () => {
    expect(deriveHardinessZone(-80)).toBe('1a');
    expect(deriveHardinessZone(40)).toBe('13b');
  });
});

describe('the percentile', () => {
  it('returns an observed value rather than interpolating between two', () => {
    const sample = [100, 110, 120, 130, 140];
    expect(sample).toContain(percentile(sample, 0.5));
    expect(percentile(sample, 0.1)).toBe(100);
    expect(percentile(sample, 0.9)).toBe(140);
  });
});

describe('the derivation', () => {
  it('counts the last spring frost of every year into a band', () => {
    const days = [
      ...syntheticYear(2020, 100, 300),
      ...syntheticYear(2021, 110, 300),
      ...syntheticYear(2022, 120, 300),
    ];
    const cell = deriveClimateCell({ ...INPUT, days });

    expect(cell.last_spring_frost.p10_day_of_year).toBe(100);
    expect(cell.last_spring_frost.p50_day_of_year).toBe(110);
    expect(cell.last_spring_frost.p90_day_of_year).toBe(120);
  });

  it('subtracts the safety margin from every first autumn frost', () => {
    const days = syntheticYear(2020, 100, 300);
    const cell = deriveClimateCell({ ...INPUT, days });

    expect(cell.first_autumn_frost.p50_day_of_year).toBe(300 - AUTUMN_FROST_SAFETY_MARGIN_DAYS);
  });

  it('records the derived zone alongside an official one rather than overwriting it', () => {
    const days = syntheticYear(2020, 100, 300);
    const cell = deriveClimateCell({
      ...INPUT,
      days,
      officialZone: { zone: '5a', source: 'usda_phzm' },
    });

    expect(cell.hardiness_zone).toBe('5a');
    expect(cell.zone_source).toBe('usda_phzm');
    // The synthetic archive never drops below -2, so the derived zone is far
    // milder. Keeping both is what makes them comparable.
    expect(cell.derived_hardiness_zone).not.toBe('5a');
  });

  it('falls back to the derived zone when no official one is supplied', () => {
    const cell = deriveClimateCell({ ...INPUT, days: syntheticYear(2020, 100, 300) });
    expect(cell.zone_source).toBe('derived');
    expect(cell.hardiness_zone).toBe(cell.derived_hardiness_zone);
  });

  it('refuses to guess when the archive holds no frost at all', () => {
    const days = syntheticYear(2020, 0, DAYS_IN_YEAR + 1);
    expect(() => deriveClimateCell({ ...INPUT, days })).toThrow('no frost in one half of the year');
  });

  it('is reproducible: the same archive derives the same cell', () => {
    const days = [...syntheticYear(2020, 100, 300), ...syntheticYear(2021, 108, 296)];
    const first = deriveClimateCell({ ...INPUT, days });
    const second = deriveClimateCell({ ...INPUT, days });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });
});
