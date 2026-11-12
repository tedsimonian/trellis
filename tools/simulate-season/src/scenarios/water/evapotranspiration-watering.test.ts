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
const unansweredSun: GardenSpace = { ...fixture };
delete unansweredSun.sun_hours_estimate;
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

async function releasedWith(
  recording: typeof minneapolis,
  evapotranspirationMm: number | 'recorded',
  exposure: GardenSpace['exposure'] = 'outdoor',
  bedDepthCm?: number,
  sunHours?: number,
  rainFellMm = RAIN_FELL_YESTERDAY_MM,
) {
  const containers = fixture.containers.map((one) =>
    bedDepthCm === undefined ? one : { ...one, depth_cm: bedDepthCm },
  );
  const space: GardenSpace = {
    ...unansweredSun,
    containers,
    exposure,
    plantings: [planting],
    ...(sunHours === undefined ? {} : { sun_hours_estimate: sunHours }),
  };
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
      recent_rain: [{ date: yesterday(), precipitation_mm: rainFellMm }],
    },
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return day.released;
}

async function outdoorWaterWith(
  recording: typeof minneapolis,
  evapotranspirationMm: number | 'recorded',
) {
  const released = await releasedWith(recording, evapotranspirationMm);
  return released.filter((one) => one.family === 'water.outdoor').length;
}

async function depthWith(
  recording: typeof minneapolis,
  evapotranspirationMm: number | 'recorded',
  exposure: 'outdoor' | 'greenhouse',
  bedDepthCm?: number,
  sunHours?: number,
  rainFellMm?: number,
) {
  const released = await releasedWith(
    recording,
    evapotranspirationMm,
    exposure,
    bedDepthCm,
    sunHours,
    rainFellMm,
  );
  const card = released.find((one) => one.family === `water.${exposure}`);
  assert.ok(card);
  const depth = card.slot_values['water_depth'];
  assert.equal(typeof depth, 'number');
  return Number(depth);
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
  const hotter = await depthWith(flagstaff, 'recorded', 'outdoor');
  const milder = await depthWith(minneapolis, 'recorded', 'outdoor');
  assert.ok(hotter > milder);
});

await test('a greenhouse is not watered by the outdoor evapotranspiration', async () => {
  assert.equal(
    await depthWith(minneapolis, 8, 'greenhouse'),
    await depthWith(minneapolis, 2, 'greenhouse'),
  );
});

const SHALLOW_BED_DEPTH_CM = 15;
const DEEP_BED_DEPTH_CM = 60;
const DESERT_EVAPOTRANSPIRATION_MM = 12;
const SHALLOW_BED_HOLDS_MM = 19;

await test('a shallow bed in desert heat is never given more than it holds in one watering', async () => {
  const shallow = await depthWith(
    flagstaff,
    DESERT_EVAPOTRANSPIRATION_MM,
    'outdoor',
    SHALLOW_BED_DEPTH_CM,
  );
  assert.ok(shallow <= SHALLOW_BED_HOLDS_MM);
});

await test('a deep bed in the same heat is given more at once than a shallow one', async () => {
  const deep = await depthWith(
    flagstaff,
    DESERT_EVAPOTRANSPIRATION_MM,
    'outdoor',
    DEEP_BED_DEPTH_CM,
  );
  const shallow = await depthWith(
    flagstaff,
    DESERT_EVAPOTRANSPIRATION_MM,
    'outdoor',
    SHALLOW_BED_DEPTH_CM,
  );
  assert.ok(deep > shallow);
});

await test('part sun asks for less water than full sun, and less again under four hours', async () => {
  const full = await depthWith(minneapolis, 8, 'outdoor', undefined, 8);
  const part = await depthWith(minneapolis, 8, 'outdoor', undefined, 5);
  const shade = await depthWith(minneapolis, 8, 'outdoor', undefined, 2);
  assert.ok(part < full);
  assert.ok(shade < part);
  assert.equal(await depthWith(minneapolis, 8, 'outdoor'), full);
});

await test('less sun asks for less water in a hot spell and in a cool spell', async () => {
  const NO_RAIN_MM = 0;
  for (const evapotranspirationMm of [14, 1]) {
    const depthAt = (sunHours: number) =>
      depthWith(minneapolis, evapotranspirationMm, 'outdoor', undefined, sunHours, NO_RAIN_MM);
    const [full, part, shade] = [await depthAt(8), await depthAt(5), await depthAt(2)];
    assert.ok(part < full);
    assert.ok(shade < part);
  }
});
