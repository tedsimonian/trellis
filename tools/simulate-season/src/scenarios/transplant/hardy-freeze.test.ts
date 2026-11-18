import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  type CalendarDay,
  type ForecastDay,
  forecastDaySchema,
  type GardenSpace,
  plantingSchema,
  readForecast,
} from '@trellis/domain';
import { loadSpaceFile } from '@trellis/garden-loader';
import { replaySeason } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const account = await loadSpaceFile('fixtures/minneapolis-raised-bed.yaml');
const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const crops = await loadCropIndex();
const climate = await loadClimate(account, calendarDay('2027-03-01'));

const HARD_FREEZE_C = -10;
const MILD_NIGHT_C = 2;

function nights(lowOn: (date: string) => number): ForecastDay[] {
  return recording.days.map((day) =>
    forecastDaySchema.parse({
      ...day,
      temperature_min_c: lowOn(day.date),
      temperature_max_c: 10,
      frost_probability: 0,
      frost_band: 'none',
    }),
  );
}

function transplantOn(days: readonly ForecastDay[], on: CalendarDay): string | undefined {
  const kale = plantingSchema.parse({
    id: 'kale',
    container_id: 'grow-bags',
    crop_slug: 'kale',
    quantity: 3,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-02-20',
    started_on: '2027-02-10',
    raised_under_cover: true,
    hardening_off_days_done: 14,
    last_hardened_off_on: '2027-03-10',
  });
  const space: GardenSpace = { ...account, plantings: [kale] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: [...days] }),
    from: on,
  });
  return season.days
    .flatMap((day) => (day.date === on ? day.released : []))
    .find((card) => card.family === 'transplant')?.template_id;
}

const EARLY = calendarDay('2027-03-20');
const LATE = calendarDay('2027-05-20');

await test('a hardy crop is not planted out ahead of a night colder than it can take', () => {
  assert.equal(
    transplantOn(
      nights(() => MILD_NIGHT_C),
      EARLY,
    ),
    'transplant.plant_out_light_frost_planter',
  );
  assert.equal(
    transplantOn(
      nights((date) => (date === '2027-03-22' ? HARD_FREEZE_C : MILD_NIGHT_C)),
      EARLY,
    ),
    undefined,
  );
});

await test('a hardy crop planted out after the last frost is not told it can take frost', () => {
  assert.equal(
    transplantOn(
      nights(() => MILD_NIGHT_C),
      LATE,
    ),
    'transplant.plant_out_planter',
  );
});
