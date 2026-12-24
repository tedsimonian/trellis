import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ClimateCell } from '@trellis/domain';

import { guardFrostDates, UNTRUSTED_TERRAIN_MARGIN_DAYS } from './frost-date-guard.js';

const NORTHERN: ClimateCell = {
  cell_key: '35.14,-111.67',
  latitude: 35.14,
  longitude: -111.67,
  hardiness_zone: '6a',
  zone_source: 'usda_phzm',
  derived_hardiness_zone: '7a',
  mean_annual_extreme_min_c: -16.2,
  last_spring_frost: { p10_day_of_year: 106, p50_day_of_year: 119, p90_day_of_year: 135 },
  first_autumn_frost: { p10_day_of_year: 273, p50_day_of_year: 288, p90_day_of_year: 309 },
  growing_season_days: 169,
  soil_temp_10c_day_of_year: 99,
  warm_nights_day_of_year: 164,
  warm_soil_day_of_year: 133,
  warm_soil_never: false,
  source_note: 'synthetic',
  computed_at: '2026-01-01T00:00:00Z',
};

const SOUTHERN: ClimateCell = {
  ...NORTHERN,
  cell_key: '-33.90,151.20',
  latitude: -33.9,
  longitude: 151.2,
  last_spring_frost: { p10_day_of_year: 290, p50_day_of_year: 294, p90_day_of_year: 298 },
  first_autumn_frost: { p10_day_of_year: 103, p50_day_of_year: 107, p90_day_of_year: 111 },
  growing_season_days: 178,
};

void test('an untrustworthy northern cell is pulled in at both ends and the input is left alone', () => {
  const guarded = guardFrostDates(NORTHERN);
  assert.equal(
    guarded.cell.last_spring_frost.p50_day_of_year,
    NORTHERN.last_spring_frost.p50_day_of_year + UNTRUSTED_TERRAIN_MARGIN_DAYS,
  );
  assert.equal(
    guarded.cell.first_autumn_frost.p50_day_of_year,
    NORTHERN.first_autumn_frost.p50_day_of_year - UNTRUSTED_TERRAIN_MARGIN_DAYS,
  );
  assert.equal(NORTHERN.last_spring_frost.p50_day_of_year, 119);
  assert.equal(guarded.cell.growing_season_days, 169 - 2 * UNTRUSTED_TERRAIN_MARGIN_DAYS);
});

void test('an untrustworthy southern cell keeps a wrapping season after the terrain margin', () => {
  const guarded = guardFrostDates(SOUTHERN);
  assert.equal(
    guarded.cell.last_spring_frost.p50_day_of_year,
    SOUTHERN.last_spring_frost.p50_day_of_year + UNTRUSTED_TERRAIN_MARGIN_DAYS,
  );
  assert.equal(
    guarded.cell.first_autumn_frost.p50_day_of_year,
    SOUTHERN.first_autumn_frost.p50_day_of_year - UNTRUSTED_TERRAIN_MARGIN_DAYS,
  );
  assert.equal(
    guarded.cell.growing_season_days,
    SOUTHERN.growing_season_days - 2 * UNTRUSTED_TERRAIN_MARGIN_DAYS,
  );
  assert.equal(SOUTHERN.growing_season_days, 178);
});

void test('guarding a cell that was already guarded would move the dates twice', () => {
  const once = guardFrostDates(NORTHERN).cell;
  const twice = guardFrostDates(once).cell;
  assert.equal(
    twice.last_spring_frost.p50_day_of_year,
    NORTHERN.last_spring_frost.p50_day_of_year + 2 * UNTRUSTED_TERRAIN_MARGIN_DAYS,
  );
});
