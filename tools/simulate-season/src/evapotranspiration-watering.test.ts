import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  parseIsoDate,
  type Planting,
  readForecast,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const TODAY = calendarDay('2027-07-06');
const RAIN_FELL_YESTERDAY_MM = 14;

async function recorded(file: string) {
  return forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, file), 'utf8')),
  );
}

const minneapolis = await recorded('44.98_-93.26_2027-03-01.json');
const flagstaff = await recorded('35.14_-111.67_2027-03-01.json');
const crops = indexCropsBySlug(await loadValidatedCrops());
const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(fixture);
const [tomato] = fixture.plantings;
assert.ok(tomato);
const planting: Planting = {
  ...tomato,
  status: 'active',
  current_stage_key: 'fruiting',
  stage_entered_on: calendarDay('2027-07-01'),
};

function yesterday() {
  return formatIsoDate(addDays(parseIsoDate(TODAY), -1));
}

async function outdoorWaterWith(
  recording: typeof minneapolis,
  evapotranspirationMm: number | 'recorded',
) {
  const space: GardenSpace = { ...fixture, plantings: [planting] };
  const { cell: climate } = await loadGuardedCell(space, TODAY);
  const reading = readForecast({
    ...recording,
    days: recording.days.map((one) => ({
      ...one,
      precipitation_mm: 0,
      reference_evapotranspiration_mm:
        evapotranspirationMm === 'recorded'
          ? one.reference_evapotranspiration_mm
          : evapotranspirationMm,
    })),
  });
  const last = formatIsoDate(addDays(parseIsoDate(TODAY), FORECAST_HORIZON_DAYS - 1));
  const day = runDay({
    at: parseIsoDate(TODAY),
    today: TODAY,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: {
      ...reading,
      days: reading.days.narrowedTo(TODAY, last),
      recent_rain: [{ date: yesterday(), precipitation_mm: RAIN_FELL_YESTERDAY_MM }],
    },
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    answered: new Set(),
    unanswered: [],
    releasedThisWeek: 0,
  });
  return day.released.filter((one) => one.family === 'water.outdoor').length;
}

await test('the same rain covers the plant on cool days and not on hot ones', async () => {
  assert.equal(await outdoorWaterWith(minneapolis, 2), 0);
  assert.equal(await outdoorWaterWith(minneapolis, 8), 1);
});

await test('a day with no evapotranspiration figure leaves the stated need alone', async () => {
  const stated = await outdoorWaterWith(
    {
      ...minneapolis,
      days: minneapolis.days.map((one) => ({ ...one, reference_evapotranspiration_mm: null })),
    },
    'recorded',
  );
  assert.equal(stated, await outdoorWaterWith(minneapolis, 4));
});

await test('the recorded Flagstaff July asks for more than the recorded Minneapolis one', async () => {
  const hotter = await outdoorWaterWith(flagstaff, 'recorded');
  const milder = await outdoorWaterWith(minneapolis, 'recorded');
  assert.ok(hotter >= milder);
});
