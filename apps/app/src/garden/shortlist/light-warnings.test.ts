import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ClimateCell, GardenSpace } from '@trellis/domain';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { plantsThatNoLongerFit } from './light-warnings';

const CLIMATE = {
  cell_key: '44.98,-93.26',
  latitude: 44.98,
  longitude: -93.26,
  hardiness_zone: '5a',
  zone_source: 'usda_phzm',
  mean_annual_extreme_min_c: -28.8,
  last_spring_frost: { p10_day_of_year: 99, p50_day_of_year: 111, p90_day_of_year: 123 },
  first_autumn_frost: { p10_day_of_year: 268, p50_day_of_year: 287, p90_day_of_year: 299 },
  growing_season_days: 176,
  soil_temp_10c_day_of_year: 101,
  warm_nights_day_of_year: null,
  warm_soil_day_of_year: null,
  warm_soil_never: null,
  source_note: '',
  computed_at: '2026-08-07T00:00:00.000Z',
} as ClimateCell;

const TODAY = new Date('2027-04-20T12:00:00Z');

function space(fields: object, slugs: readonly string[], status = 'active'): GardenSpace {
  return {
    id: 's1',
    containers: [],
    plantings: slugs.map((slug, index) => ({ id: `p${String(index)}`, crop_slug: slug, status })),
    ...fields,
  } as unknown as GardenSpace;
}

void test('less sun than a plant needs warns about that plant', () => {
  const outdoor = space({ exposure: 'outdoor', sun_hours_estimate: 8 }, ['cherry-tomato']);
  const lines = plantsThatNoLongerFit({
    space: outdoor,
    change: { kind: 'sun', hours: 4 },
    catalogue: CROP_CATALOGUE,
    climate: CLIMATE,
    today: TODAY,
  });
  assert.deepEqual(lines, ['Cherry tomato needs 6+ hours of sun.']);
});

void test('enough sun, unknown sun and finished plants warn about nothing', () => {
  const outdoor = space({ exposure: 'outdoor', sun_hours_estimate: 8 }, ['cherry-tomato']);
  const ask = (hours: number | undefined, subject: GardenSpace = outdoor): readonly string[] =>
    plantsThatNoLongerFit({
      space: subject,
      change: { kind: 'sun', hours },
      catalogue: CROP_CATALOGUE,
      climate: CLIMATE,
      today: TODAY,
    });
  assert.deepEqual(ask(6), []);
  assert.deepEqual(ask(undefined), []);
  const finished = space(
    { exposure: 'outdoor', sun_hours_estimate: 8 },
    ['cherry-tomato'],
    'harvested',
  );
  assert.deepEqual(ask(2, finished), []);
});

void test('a plant that already did not fit is not warned about again', () => {
  const dim = space({ exposure: 'outdoor', sun_hours_estimate: 4 }, ['cherry-tomato']);
  const lines = plantsThatNoLongerFit({
    space: dim,
    change: { kind: 'sun', hours: 3 },
    catalogue: CROP_CATALOGUE,
    climate: CLIMATE,
    today: TODAY,
  });
  assert.deepEqual(lines, []);
});

void test('dropping the grow light warns about plants that need one', () => {
  const lit = space({ exposure: 'indoor', grow_light: 'supplemental' }, ['basil']);
  const lines = plantsThatNoLongerFit({
    space: lit,
    change: { kind: 'growLight', growLight: 'none' },
    catalogue: CROP_CATALOGUE,
    climate: CLIMATE,
    today: TODAY,
  });
  assert.deepEqual(lines, ['Basil needs a grow light.']);
});
