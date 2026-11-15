import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  defaultUnitPreferences,
  forecastSchema,
  formatIsoDate,
  parseIsoDate,
  positiveInt,
  readForecast,
  type ClimateCell,
  type GardenSpace,
  type Task,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const BOUGHT_INSTEAD = 'acquire.plant.sowing_closed';

const SOW_INDOORS = 'sow.indoor';

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
assert.ok(bed);
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast({ ...recording, days: [] });
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, calendarDay('2026-03-01'));
const units = defaultUnitPreferences(bed.location.country);

const TAMPA_CLIMATE: ClimateCell = {
  ...climate,
  hardiness_zone: '9b',
  mean_annual_extreme_min_c: -3.5,
  last_spring_frost: { p10_day_of_year: 20, p50_day_of_year: 40, p90_day_of_year: 60 },
  first_autumn_frost: { p10_day_of_year: 330, p50_day_of_year: 349, p90_day_of_year: 365 },
  growing_season_days: 309,
  soil_temp_10c_day_of_year: 1,
  warm_nights_day_of_year: null,
};

const kalePlannedInSeptember: GardenSpace = {
  ...bed,
  plantings: [
    {
      ...firstPlanting,
      crop_slug: 'kale',
      cultivar: undefined,
      quantity: positiveInt(4),
      status: 'planned',
      source: 'seed',
      raised_under_cover: true,
      stage_entered_on: calendarDay('2026-09-15'),
    },
  ],
};

const kaleSownInNovember: GardenSpace = {
  ...kalePlannedInSeptember,
  plantings: [
    {
      ...firstPlanting,
      crop_slug: 'kale',
      cultivar: undefined,
      quantity: positiveInt(4),
      status: 'active',
      source: 'seed',
      raised_under_cover: true,
      current_stage_key: 'seedling',
      stage_entered_on: calendarDay('2026-11-24'),
      started_on: calendarDay('2026-11-24'),
    },
  ],
};

const CHARLESTON_CLIMATE: ClimateCell = {
  ...climate,
  hardiness_zone: '8b',
  mean_annual_extreme_min_c: -8,
  last_spring_frost: { p10_day_of_year: 45, p50_day_of_year: 62, p90_day_of_year: 80 },
  first_autumn_frost: { p10_day_of_year: 310, p50_day_of_year: 325, p90_day_of_year: 340 },
  growing_season_days: 263,
  soil_temp_10c_day_of_year: 60,
  warm_nights_day_of_year: null,
};

const broccoliPlannedInNovember: GardenSpace = {
  ...kalePlannedInSeptember,
  plantings: [
    {
      ...firstPlanting,
      crop_slug: 'broccoli',
      cultivar: undefined,
      quantity: positiveInt(4),
      status: 'planned',
      source: 'seed',
      raised_under_cover: true,
      stage_entered_on: calendarDay('2026-11-15'),
    },
  ],
};

function tasksByDay(
  first: string,
  dayCount: number,
  space: GardenSpace = kalePlannedInSeptember,
  cell: ClimateCell = TAMPA_CLIMATE,
): readonly (readonly Task[])[] {
  const days: (readonly Task[])[] = [];
  for (let index = 0; index < dayCount; index += 1) {
    const today = calendarDay(formatIsoDate(addDays(parseIsoDate(calendarDay(first)), index)));
    const outcome = runDay({
      at: parseIsoDate(today),
      today,
      units,
      space,
      crops,
      climate: cell,
      forecast,
      forecastReach: 'stops_short_of_today',
      minutesAWeek: null,
      openTasks: [],
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedThisWeek: 0,
    });
    days.push(outcome.tasks);
  }
  return days;
}

function templatesByDay(first: string, dayCount: number): readonly (readonly string[])[] {
  return tasksByDay(first, dayCount).map((tasks) => tasks.map((task) => task.template_id));
}

void test('while an autumn indoor sowing is offered, the gardener is not told it is too late to sow seed', () => {
  const days = templatesByDay('2026-11-10', 24);
  assert.ok(days.some((ids) => ids.some((id) => id.startsWith(SOW_INDOORS))));
  assert.deepEqual(
    days.filter((ids) => ids.some((id) => id.startsWith(BOUGHT_INSTEAD))),
    [],
  );
});

void test('an autumn indoor sowing is not told it waits for the last frost', () => {
  const sowing = tasksByDay('2026-11-10', 24)
    .flat()
    .filter((task) => task.template_id.startsWith(SOW_INDOORS));
  assert.ok(sowing.length > 0);
  assert.deepEqual(
    sowing.filter((task) => !task.template_id.startsWith('sow.indoor.autumn')),
    [],
  );
});

const TOO_HOT = /too hot/i;

const LAST_FROST = /last frost/i;

void test('a November kale sowing where it is still hot says it is too hot outside', () => {
  const sowing = tasksByDay('2026-11-10', 24)
    .flat()
    .filter((task) => task.template_id.startsWith(SOW_INDOORS));
  assert.ok(sowing.length > 0);
  assert.ok(sowing.every((task) => TOO_HOT.test(task.instructions)));
});

void test('a December broccoli sowing in a mild winter is not told it is too hot or waits for the last frost', () => {
  const sowing = tasksByDay('2026-12-01', 45, broccoliPlannedInNovember, CHARLESTON_CLIMATE)
    .flat()
    .filter((task) => task.template_id.startsWith(SOW_INDOORS));
  assert.ok(sowing.length > 0);
  assert.deepEqual(
    sowing.filter((task) => TOO_HOT.test(task.instructions) || LAST_FROST.test(task.instructions)),
    [],
  );
  assert.equal(new Set(sowing.map((task) => task.template_id)).size, 1);
});

const TAMPA_KALE_PLANT_OUT = '2027-01-05';

void test('kale sown in autumn is hardened off for the plant-out day its sowing was dated from', () => {
  const first = tasksByDay('2026-11-24', 40, kaleSownInNovember)
    .flat()
    .find((task) => task.template_id.startsWith('harden_off'));
  assert.ok(first);
  assert.equal(first.slot_values['planting_out_date'], TAMPA_KALE_PLANT_OUT);
});

const TAMPA_AVERAGE_LAST_FROST = '2027-02-09';

const DAYS_LEFT_IN_THE_YEAR = 52;

void test('where no hard freeze comes, plants bought instead of seed are wanted before next spring’s last frost', () => {
  const neededBy = tasksByDay('2026-11-10', DAYS_LEFT_IN_THE_YEAR)
    .flat()
    .filter((task) => task.template_id.startsWith(BOUGHT_INSTEAD))
    .flatMap((task) =>
      task.slot_values['needed_by'] === undefined ? [] : [String(task.slot_values['needed_by'])],
    );
  assert.ok(neededBy.length > 0);
  assert.deepEqual(
    neededBy.filter((day) => day > TAMPA_AVERAGE_LAST_FROST),
    [],
  );
});

const SHORTEST_HARDENING_RUN_DAYS = 9;

const broccoliBought: GardenSpace = {
  ...kalePlannedInSeptember,
  plantings: kalePlannedInSeptember.plantings.map((planting) => ({
    ...planting,
    crop_slug: 'broccoli',
    source: 'seedling' as const,
    status: 'active' as const,
    current_stage_key: 'seedling' as const,
    raised_under_cover: true,
    started_on: calendarDay('2026-09-20'),
    last_watered_on: calendarDay('2026-09-20'),
    stage_entered_on: calendarDay('2026-09-20'),
    hardening_off_days_done: SHORTEST_HARDENING_RUN_DAYS,
    hardening_run_days: SHORTEST_HARDENING_RUN_DAYS,
  })),
};

void test('where no hard freeze comes, a bought hardy plant is asked for after the light frost date too', () => {
  for (const day of ['2026-12-10', '2026-12-16', '2026-12-20'] as const) {
    const today = calendarDay(day);
    const outcome = runDay({
      at: parseIsoDate(today),
      today,
      units,
      space: broccoliBought,
      crops,
      climate: TAMPA_CLIMATE,
      forecast,
      forecastReach: 'stops_short_of_today',
      minutesAWeek: null,
      openTasks: [],
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedThisWeek: 0,
    });
    assert.ok(
      outcome.tasks.some((task) => task.template_id === 'transplant.plant_out'),
      day,
    );
  }
});

const broccoliToBuy: GardenSpace = {
  ...kalePlannedInSeptember,
  plantings: kalePlannedInSeptember.plantings.map((planting) => ({
    ...planting,
    crop_slug: 'broccoli',
    source: 'seedling' as const,
    current_stage_key: 'seedling' as const,
    stage_entered_on: calendarDay('2026-09-20'),
  })),
};

void test('where no hard freeze comes, a hardy plant to buy is asked for in autumn rather than held past the light frost', () => {
  const today = calendarDay('2026-09-20');
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units,
    space: broccoliToBuy,
    crops,
    climate: TAMPA_CLIMATE,
    forecast,
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  assert.ok(outcome.tasks.some((task) => task.template_id.startsWith('acquire.plant')));
});
