import assert from 'node:assert/strict';
import { test } from 'node:test';

import { climateCellColumns } from '@trellis/db/garden-write';
import type { ClimateCell } from '@trellis/domain';

import { cellAsStored, type ReadStoredCell } from './stored-cell';

const MEASURED_WARM_NIGHTS_DAY = 155;

const measured: ClimateCell = {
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
  warm_nights_day_of_year: MEASURED_WARM_NIGHTS_DAY,
  source_note: 'measured on the phone',
  computed_at: '2026-11-01T00:00:00.000Z',
};

function answering(data: unknown, error: { message: string } | null = null): ReadStoredCell {
  return () => Promise.resolve({ data, error, status: error === null ? 200 : 500 });
}

void test('a place the account already holds with no warm nights day is planned without one', async () => {
  const stored = { ...climateCellColumns(measured), warm_nights_doy: null };
  const kept = await cellAsStored(measured, answering([stored]));
  assert.equal(kept.warm_nights_day_of_year, null);
});

void test('a place the account holds no cell for keeps the phone measurement', async () => {
  const kept = await cellAsStored(measured, answering([]));
  assert.equal(kept.warm_nights_day_of_year, MEASURED_WARM_NIGHTS_DAY);
});

void test('a read that fails keeps the phone measurement', async () => {
  const kept = await cellAsStored(measured, answering(null, { message: 'offline' }));
  assert.equal(kept.warm_nights_day_of_year, MEASURED_WARM_NIGHTS_DAY);
});
