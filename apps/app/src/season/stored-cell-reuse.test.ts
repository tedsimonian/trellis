import assert from 'node:assert/strict';
import { test } from 'node:test';

import { climateCellColumns } from '@trellis/db/garden-write';
import type { ClimateCell } from '@trellis/domain';

import { reusableCell } from './stored-cell-reuse';

const stored: ClimateCell = {
  cell_key: '44.98,-93.26',
  latitude: 44.98,
  longitude: -93.26,
  hardiness_zone: '5a',
  zone_source: 'derived',
  derived_hardiness_zone: '5a',
  mean_annual_extreme_min_c: -27.5,
  last_spring_frost: { p10_day_of_year: 101, p50_day_of_year: 112, p90_day_of_year: 124 },
  first_autumn_frost: { p10_day_of_year: 266, p50_day_of_year: 278, p90_day_of_year: 290 },
  growing_season_days: 166,
  soil_temp_10c_day_of_year: 101,
  warm_nights_day_of_year: 155,
  warm_soil_day_of_year: 134,
  warm_soil_never: false,
  source_note: 'measured on the phone',
  computed_at: '2026-11-01T00:00:00.000Z',
};

void test('a stored cell whose key matches is the cell the phone uses', () => {
  assert.deepEqual(reusableCell(stored.cell_key, [climateCellColumns(stored)]), stored);
});

void test('a stored cell for another place is not used', () => {
  assert.equal(reusableCell('35.14,-111.67', [climateCellColumns(stored)]), null);
});

void test('no row, or a row the schema refuses, leaves the phone to derive the cell', () => {
  assert.equal(reusableCell(stored.cell_key, []), null);
  assert.equal(reusableCell(stored.cell_key, null), null);
  assert.equal(reusableCell(stored.cell_key, [{ cell_key: stored.cell_key }]), null);
});
