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
  REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY,
  recentRainAsOf,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { replaySeason, runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const TODAY = calendarDay('2027-07-06');
const HEAVY_RAIN_MM = 83;

const recorded = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const recording = {
  ...recorded,
  days: recorded.days.map((one) => ({
    ...one,
    reference_evapotranspiration_mm: REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY,
  })),
};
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
  rain: { readonly fell: number; readonly today: number | null } = {
    fell: HEAVY_RAIN_MM,
    today: null,
  },
  gaugeDays = 0,
) {
  const space: GardenSpace = { ...fixture, plantings: [planting], shade_level: shade };
  const { cell: climate } = await loadGuardedCell(space, TODAY);
  const forecastToday = rain.today;
  const reading = readForecast(
    forecastToday === null
      ? recording
      : {
          ...recording,
          days: recording.days.map((one) => ({
            ...one,
            precipitation_mm: one.date === TODAY ? forecastToday : 0,
          })),
        },
  );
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
          : [{ date: daysBefore(rainDaysBack), precipitation_mm: rain.fell }],
    },
    forecastReach: 'reaches_today',
    sensorRainDays: Array.from({ length: gaugeDays }, (_, index) => daysBefore(index + 1)),
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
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

await test('rain that fell and rain forecast today are added together', async () => {
  const half = { fell: 12, today: 12 };
  assert.equal((await outdoorWaterOn(null, 'none', { fell: 0, today: 12 })).cards.length, 1);
  assert.equal((await outdoorWaterOn(1, 'none', { fell: 12, today: 0 })).cards.length, 1);
  const { cards, held } = await outdoorWaterOn(1, 'none', half);
  assert.equal(cards.length, 0);
  assert.equal(held.length, 1);
});

await test('measured rain wins over an old prediction for the same day', () => {
  const yesterday = daysBefore(1);
  const reading = readForecast({
    ...recording,
    days: recording.days
      .map((one) => ({ ...one, date: yesterday, precipitation_mm: 0 }))
      .slice(0, 1),
    recent_rain: [{ date: yesterday, precipitation_mm: HEAVY_RAIN_MM }],
  });
  assert.deepEqual(recentRainAsOf(reading, TODAY), [
    { date: yesterday, precipitation_mm: HEAVY_RAIN_MM },
  ]);
});

const WHOLE_WEEK_OF_GAUGE_DAYS = 7;

await test('a hold on rain a whole gauge measured says the gauge decided', async () => {
  const { held } = await outdoorWaterOn(1, 'none', undefined, WHOLE_WEEK_OF_GAUGE_DAYS);
  assert.equal(held.length, 1);
  assert.equal(held[0]?.note?.kind === 'rain_fell' && held[0].note.measured_by, 'gauge');
});

await test('a hold on rain with a gauge day missing says the forecast decided', async () => {
  const { held } = await outdoorWaterOn(1, 'none', undefined, 1);
  assert.equal(held[0]?.note?.kind === 'rain_fell' && held[0].note.measured_by, 'forecast');
});

await test('a hold with no gauge says the forecast decided', async () => {
  const { held } = await outdoorWaterOn(1);
  assert.equal(held[0]?.note?.kind === 'rain_fell' && held[0].note.measured_by, 'forecast');
});

await test('a watering card the gauge brought back says so', async () => {
  const gauge = await outdoorWaterOn(null, 'none', undefined, WHOLE_WEEK_OF_GAUGE_DAYS);
  assert.match(
    String(gauge.cards[0]?.slot_values['connective_weather_clause']),
    /^Your gauge didn't measure enough rain in the last \d days/,
  );
  const grid = await outdoorWaterOn(null);
  assert.equal(grid.cards[0]?.slot_values['connective_weather_clause'], undefined);
});

async function replayedRainNote(sensorRainDays: readonly CalendarDay[]) {
  const space: GardenSpace = { ...fixture, plantings: [planting] };
  const { cell: climate } = await loadGuardedCell(space, TODAY);
  const reading = readForecast(recording);
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: {
      ...reading,
      recent_rain: Array.from({ length: WHOLE_WEEK_OF_GAUGE_DAYS }, (_, index) => ({
        date: daysBefore(index + 1),
        precipitation_mm: HEAVY_RAIN_MM,
      })),
    },
    sensorRainDays,
    from: TODAY,
  });
  const today = season.days.find((day) => day.date === TODAY);
  return today?.held.find((note) => note.reason.kind === 'rain_fell')?.reason;
}

async function replayedMeasuredBy(sensorRainDays: readonly CalendarDay[]) {
  const reason = await replayedRainNote(sensorRainDays);
  return reason?.kind === 'rain_fell' ? reason.measured_by : undefined;
}

await test('the replay the phone runs says the gauge decided a hold on gauge rain', async () => {
  const gaugeWeek = Array.from({ length: WHOLE_WEEK_OF_GAUGE_DAYS }, (_, index) =>
    daysBefore(index + 1),
  );
  assert.equal(await replayedMeasuredBy(gaugeWeek), 'gauge');
  assert.equal(await replayedMeasuredBy([]), 'forecast');
});
