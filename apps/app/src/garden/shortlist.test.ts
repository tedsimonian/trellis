import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  defaultUnitPreferences,
  type ClimateCell,
  type CropCategory,
  type Location,
} from '@trellis/domain';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { answersAfter, NO_ANSWERS, type PurposeAnswer } from '../model/answers';
import { shortlistFrom } from './facts';

const TODAY = calendarDay('2027-04-20');
const FOR_EATING: readonly CropCategory[] = [
  'vegetable_leaf',
  'vegetable_root',
  'vegetable_fruit',
  'legume',
  'herb',
  'soft_fruit',
  'tree_fruit',
];

const units = defaultUnitPreferences('US');

const MINNEAPOLIS: Location = {
  label: 'Minneapolis, Minnesota',
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  country: 'US',
  source: 'manual',
};

const MINNEAPOLIS_CLIMATE: ClimateCell = {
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
  source_note: 'Minneapolis, 1995 to 2024.',
  computed_at: '2026-08-07T00:00:00.000Z',
};

function offeredFor(purpose: PurposeAnswer | null): readonly CropCategory[] {
  const answers = answersAfter(NO_ANSWERS, {
    place: { location: MINNEAPOLIS, climate: MINNEAPOLIS_CLIMATE },
    exposure: 'outdoor',
    sunHours: 'over_8h',
    purpose,
  });
  const shortlist = shortlistFrom(
    answers,
    units,
    Object.values(CROP_CATALOGUE),
    new Date(`${TODAY}T12:00:00Z`),
  );
  assert.ok(shortlist);
  return shortlist.offered.map((row) => row.crop.crop_category);
}

void test('a food garden is offered food only', () => {
  const offered = offeredFor('food');
  assert.ok(offered.length > 0);
  assert.ok(offered.every((category) => FOR_EATING.includes(category)));
});

void test('a flower garden is offered flowers only', () => {
  const offered = offeredFor('flowers');
  assert.ok(offered.length > 0);
  assert.ok(offered.every((category) => !FOR_EATING.includes(category)));
});

void test('both puts food ahead of every flower', () => {
  const offered = offeredFor('both');
  const firstFlower = offered.findIndex((category) => !FOR_EATING.includes(category));
  const lastFood = offered.findLastIndex((category) => FOR_EATING.includes(category));
  assert.ok(lastFood >= 0);
  assert.ok(firstFlower === -1 || firstFlower > lastFood);
});
