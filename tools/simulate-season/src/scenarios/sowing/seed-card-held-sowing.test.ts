import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  climateCellSchema,
  defaultUnitPreferences,
  forecastSchema,
  formatIsoDate,
  parseIsoDate,
  positiveInt,
  readForecast,
  type GardenSpace,
} from '@trellis/domain';
import { loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const PHOENIX_CELL = climateCellSchema.parse({
  cell_key: '33.45,-112.07',
  latitude: 33.45,
  longitude: -112.07,
  hardiness_zone: '9b',
  zone_source: 'derived',
  derived_hardiness_zone: '9b',
  mean_annual_extreme_min_c: -1.4,
  last_spring_frost: { p10_day_of_year: 4, p50_day_of_year: 28, p90_day_of_year: 55 },
  first_autumn_frost: { p10_day_of_year: 323, p50_day_of_year: 339, p90_day_of_year: 354 },
  growing_season_days: 311,
  soil_temp_10c_day_of_year: 1,
  warm_nights_day_of_year: null,
  source_note:
    'Derived from Open-Meteo era5_land daily minimum air temperature and 6 cm soil temperature at 33.45,-112.07 for 1995-01-01 to 2024-12-31, timezone America/Phoenix.',
  computed_at: '2026-10-30T12:00:00.000Z',
});

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
assert.ok(bed);
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
const phoenixBeans: GardenSpace = {
  ...bed,
  location: {
    ...bed.location,
    label: 'Phoenix, AZ',
    latitude: 33.45,
    longitude: -112.07,
    timezone: 'America/Phoenix',
    admin1: 'Arizona',
  },
  plantings: [
    {
      ...firstPlanting,
      crop_slug: 'bush-bean',
      cultivar: undefined,
      quantity: positiveInt(13),
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: calendarDay('2027-09-01'),
      started_on: undefined,
      last_watered_on: undefined,
    },
  ],
};
const recorded = forecastSchema.parse(
  JSON.parse(
    await readFile(path.join(SEASON_FIXTURE_DIR, '33.45_-112.07_2027-09-01.json'), 'utf8'),
  ),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const units = defaultUnitPreferences('US');

const WINDOW_CLOSING_DAY = '2027-09-14';
const COLD_SOIL_C = 5;
const WARM_SOIL_C = 25;
const HOT_SOIL_C = 40;

function forecastWithSoil(soilC: number) {
  return readForecast({
    ...recorded,
    days: recorded.days.map((day) => ({ ...day, soil_temperature_c: soilC })),
  });
}

function runDayFor(at: Date, soilC: number) {
  return runDay({
    at,
    today: calendarDay(formatIsoDate(at)),
    units,
    space: phoenixBeans,
    crops,
    climate: PHOENIX_CELL,
    forecast: forecastWithSoil(soilC),
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
}

function seedCardsOn(soilC: number) {
  const outcome = runDayFor(parseIsoDate(WINDOW_CLOSING_DAY), soilC);
  return outcome.tasks.filter((task) => task.template_id.startsWith('acquire.seed'));
}

void test('no seed card goes out while cold soil holds every day left in the sowing window', () => {
  assert.deepEqual(seedCardsOn(COLD_SOIL_C), []);
  const outcome = runDayFor(parseIsoDate(WINDOW_CLOSING_DAY), COLD_SOIL_C);
  const reasons = outcome.held
    .filter((held) => held.family === 'acquire')
    .map((held) => held.reason);
  assert.equal(reasons.length, 1);
  assert.match(reasons[0] ?? '', /soil temperature .* is below the .* minimum/);
});

void test('hot air over workable soil does not hold the seed card', () => {
  assert.equal(seedCardsOn(WARM_SOIL_C).length, 1);
});

void test('no seed card goes out while hot soil holds every day left in the sowing window', () => {
  assert.deepEqual(seedCardsOn(HOT_SOIL_C), []);
});
