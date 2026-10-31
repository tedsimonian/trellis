import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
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
const HEAVY_RAIN_MM = 83;

const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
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

function daysBefore(daysBack: number): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(TODAY), -daysBack));
}

async function outdoorWaterOn(
  rainDaysBack: number | null,
  shade: GardenSpace['shade_level'] = 'none',
) {
  const space: GardenSpace = { ...fixture, plantings: [planting], shade_level: shade };
  const { cell: climate } = await loadGuardedCell(space, TODAY);
  const reading = readForecast(recording);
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
      recent_rain:
        rainDaysBack === null
          ? []
          : [{ date: daysBefore(rainDaysBack), precipitation_mm: HEAVY_RAIN_MM }],
    },
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    answered: new Set(),
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
  });
  return {
    cards: day.released.filter((one) => one.family === 'water.outdoor'),
    held: day.held.filter((one) => one.note?.kind === 'rain_fell'),
  };
}

await test('with no rain on record the plant is watered', async () => {
  const { cards } = await outdoorWaterOn(null);
  assert.equal(cards.length, 1);
});

await test('83 mm of rain yesterday holds the watering', async () => {
  const { cards, held } = await outdoorWaterOn(1);
  assert.equal(cards.length, 0);
  assert.equal(held.length, 1);
});

await test('rain from before the plant last wanted water does not hold it', async () => {
  const { cards } = await outdoorWaterOn(7);
  assert.equal(cards.length, 1);
});

await test('rain does not count for a space under a roof', async () => {
  const { cards, held } = await outdoorWaterOn(1, 'heavy');
  assert.equal(cards.length, 1);
  assert.equal(held.length, 0);
});
