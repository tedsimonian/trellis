import assert from 'node:assert/strict';
import { test } from 'node:test';

import { climateCellColumns } from '@trellis/db/garden-write';
import type { ClimateCell } from '@trellis/domain';

import { storedCellAnswer } from './stored-cell';
import type { ReadAnswer } from './replies';

const MEASURED_WARM_NIGHTS_DAY = 155;
const MEASURED_WARM_SOIL_DAY = 134;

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
  warm_soil_day_of_year: MEASURED_WARM_SOIL_DAY,
  warm_soil_never: false,
  source_note: 'measured on the phone',
  computed_at: '2026-11-01T00:00:00.000Z',
};

function answer(data: unknown, error: { message: string } | null = null): ReadAnswer {
  return { data, error, status: error === null ? 200 : 0 };
}

void test('a garden written into a stored cell with no warm nights day is replanned without one', () => {
  const stored = { ...climateCellColumns(measured), warm_nights_doy: null };
  const outcome = storedCellAnswer(measured, answer([stored]));
  assert.ok(outcome.kind === 'read');
  assert.equal(outcome.adopt?.climate.warm_nights_day_of_year, null);
});

void test('a garden written into a stored cell with no warm soil day is replanned without one', () => {
  const stored = {
    ...climateCellColumns(measured),
    warm_soil_doy: null,
    warm_soil_never: null,
  };
  const outcome = storedCellAnswer(measured, answer([stored]));
  assert.ok(outcome.kind === 'read');
  assert.equal(outcome.adopt?.climate.warm_soil_day_of_year, null);
});

void test('a stored cell the phone already plans against needs no replan', () => {
  const outcome = storedCellAnswer(measured, answer([climateCellColumns(measured)]));
  assert.deepEqual(outcome, { kind: 'read', adopt: null });
});

void test('a place not yet written leaves the phone measurement, to be read again', () => {
  assert.deepEqual(storedCellAnswer(measured, answer([])), { kind: 'unread' });
});

void test('a read refused while signed out leaves the phone measurement, to be read again', () => {
  const refused = answer(null, { message: 'permission denied for table climate_cells' });
  assert.deepEqual(storedCellAnswer(measured, refused), { kind: 'unread' });
  assert.deepEqual(storedCellAnswer(measured, null), { kind: 'unread' });
});
