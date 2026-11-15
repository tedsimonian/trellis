import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  type ForecastDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  plantingSchema,
  readForecast,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { replaySeason } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(account);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-03-01'));

const HEAVY_RAIN_MM = 25;
const LIGHT_RAIN_MM = 2;
const RAINY_DAY = '2027-05-12';

function weekWithRainOn(date: string, rainMm: number): ForecastDay[] {
  return recording.days.map((day) =>
    forecastDaySchema.parse({
      ...day,
      temperature_min_c: 15,
      temperature_max_c: 24,
      frost_probability: 0,
      frost_band: 'none',
      precipitation_mm: day.date === date ? rainMm : 0,
    }),
  );
}

function dayOf(rainMm: number) {
  const tomato = plantingSchema.parse({
    id: 'tomato',
    container_id: 'grow-bags',
    crop_slug: 'cherry-tomato',
    quantity: 3,
    source: 'seed',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-05-01',
    started_on: '2027-04-20',
    raised_under_cover: true,
    hardening_off_days_done: 4,
    last_hardened_off_on: '2027-05-11',
  });
  const space: GardenSpace = { ...account, plantings: [tomato] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: weekWithRainOn(RAINY_DAY, rainMm) }),
    from: calendarDay('2027-05-11'),
  });
  const day = season.days.find((one) => one.date === RAINY_DAY);
  assert.ok(day);
  return day;
}

await test('a hardening day with heavy rain forecast is held', () => {
  const day = dayOf(HEAVY_RAIN_MM);
  assert.deepEqual(
    day.released.filter((card) => card.family === 'harden_off'),
    [],
  );
  assert.ok(
    day.held.some(
      (note) => note.reason.kind === 'hardening_waits_for_weather' && note.reason.cause === 'rain',
    ),
  );
});

await test('a hardening day with light rain forecast goes ahead', () => {
  const day = dayOf(LIGHT_RAIN_MM);
  assert.equal(day.released.filter((card) => card.family === 'harden_off').length, 1);
});
