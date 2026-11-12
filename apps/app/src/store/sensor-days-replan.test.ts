import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type SensorRainDay } from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import { reforecastSeason } from './replan';

const TODAY = calendarDay('2026-08-18');
const WET_DAY: SensorRainDay = {
  date: calendarDay('2026-08-17'),
  precipitation_mm: 40,
  coverage: 1,
};

function replannedWith(sensorDays: readonly SensorRainDay[]): typeof SEEDED_SEASON {
  return reforecastSeason({
    wire: SEEDED_SEASON,
    spaces: SEEDED_SEASON.spaces,
    crops: new Map(Object.entries(SEEDED_SEASON.crops)),
    forecast: SEEDED_SEASON.forecast,
    today: TODAY,
    answered: new Set<string>(),
    sensorDays,
  });
}

void test('the stored forecast keeps the grid values whatever the sensor read', () => {
  assert.deepEqual(replannedWith([WET_DAY]).forecast, replannedWith([]).forecast);
});
