import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ClimateCell } from '@trellis/domain';
import { averageLastFrost, endOfTheGrowingSeason, frostCalendarAt } from '@trellis/task-engine';

const SOUTHERN: ClimateCell = {
  cell_key: '-33.90,151.20',
  latitude: -33.9,
  longitude: 151.2,
  hardiness_zone: '10a',
  zone_source: 'derived',
  mean_annual_extreme_min_c: 2,
  last_spring_frost: { p10_day_of_year: 280, p50_day_of_year: 290, p90_day_of_year: 300 },
  first_autumn_frost: { p10_day_of_year: 100, p50_day_of_year: 110, p90_day_of_year: 120 },
  growing_season_days: 185,
  soil_temp_10c_day_of_year: 250,
  warm_nights_day_of_year: 300,
  warm_soil_day_of_year: 270,
  warm_soil_never: false,
  source_note: 'synthetic',
  computed_at: '2026-01-01T00:00:00Z',
};

const FROST_FREE: ClimateCell = {
  ...SOUTHERN,
  last_spring_frost: { p10_day_of_year: 1, p50_day_of_year: 1, p90_day_of_year: 1 },
  first_autumn_frost: { p10_day_of_year: 365, p50_day_of_year: 365, p90_day_of_year: 365 },
  growing_season_days: 364,
};

const outdoor = frostCalendarAt(SOUTHERN, { exposure: 'outdoor' });

void test('a southern season plants out after the October last frost', () => {
  assert.equal(averageLastFrost(outdoor, 2026).toISOString().slice(0, 10), '2026-10-17');
});

void test('a southern season ends at the April frost of the following year', () => {
  assert.equal(endOfTheGrowingSeason(outdoor, 2026).toISOString().slice(0, 10), '2027-04-20');
});

void test('a frost-free place keeps a season that runs the calendar year', () => {
  const calendar = frostCalendarAt(FROST_FREE, { exposure: 'outdoor' });
  assert.equal(averageLastFrost(calendar, 2026).toISOString().slice(0, 10), '2026-01-01');
  assert.equal(endOfTheGrowingSeason(calendar, 2026).toISOString().slice(0, 10), '2026-12-31');
});
