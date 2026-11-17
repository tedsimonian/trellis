import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  minutesAWeekForTimeBudgetChoice,
  parseIsoDate,
  readForecast,
  type Task,
  weeklyJobAllowance,
  withSupplyMark,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { plantingAfterAcquiring, runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');

const DAYS_WALKED = 90;

const TEN_MINUTES = minutesAWeekForTimeBudgetChoice('ten_minutes');
assert.ok(TEN_MINUTES !== null);
const A_FULL_WEEK = weeklyJobAllowance(TEN_MINUTES);

const [alone] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
const [greenhouse] = await loadSpaceFiles(['fixtures/minneapolis-greenhouse.yaml']);
assert.ok(alone);
assert.ok(greenhouse);
const recording = readForecast(
  forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  ),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const cherryTomato = crops.get('cherry-tomato');
assert.ok(cherryTomato);

const boughtTomatoOutside: GardenSpace = {
  ...alone,
  plantings: alone.plantings.map((planting) => ({ ...planting, source: 'seedling' as const })),
};
const [aTomatoUnderGlass] = greenhouse.plantings;
assert.ok(aTomatoUnderGlass);
const boughtBroccoliUnderGlass: GardenSpace = {
  ...greenhouse,
  plantings: [
    {
      ...aTomatoUnderGlass,
      crop_slug: 'broccoli',
      source: 'seedling',
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: FIRST_DAY,
      started_on: undefined,
      last_watered_on: undefined,
    },
  ],
};

async function releasedInAFullWeek(space: GardenSpace, day: string): Promise<readonly Task[]> {
  const today = calendarDay(day);
  const { cell: climate } = await loadGuardedCell(space, today);
  return runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: recording,
    forecastReach: 'reaches_today',
    minutesAWeek: TEN_MINUTES,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: A_FULL_WEEK,
  }).tasks;
}

async function firstPlantList(space: GardenSpace) {
  for (let index = 0; index < DAYS_WALKED; index += 1) {
    const day = formatIsoDate(addDays(parseIsoDate(FIRST_DAY), index));
    const card = (await releasedInAFullWeek(space, day)).find((task) =>
      task.template_id.startsWith('acquire.plant'),
    );
    if (card !== undefined) return { day, card };
  }
  return null;
}

function boughtOn(space: GardenSpace, day: string): GardenSpace {
  assert.ok(cherryTomato);
  return {
    ...space,
    plantings: space.plantings.map((planting) =>
      plantingAfterAcquiring(
        cherryTomato,
        withSupplyMark(planting, 'plant', 'have_it'),
        'plant',
        calendarDay(day),
      ),
    ),
  };
}

await test('a full week does not hold back the card to buy plants before their first day outside', async () => {
  const first = await firstPlantList(boughtTomatoOutside);
  assert.ok(first, 'the card to buy plants is released in a full week');
  assert.equal(first.card.template_id, 'acquire.plant');
  const neededBy = first.card.slot_values['needed_by'];
  assert.ok(typeof neededBy === 'string' && first.day <= neededBy);
  const dayAfter = formatIsoDate(addDays(parseIsoDate(neededBy), 1));
  const nextDay = await releasedInAFullWeek(boughtOn(boughtTomatoOutside, neededBy), dayAfter);
  assert.ok(nextDay.some((task) => task.template_id.startsWith('harden_off.')));
});

await test('a full week does not hold back the card to buy plants for an unheated greenhouse', async () => {
  const first = await firstPlantList(boughtBroccoliUnderGlass);
  assert.ok(first, 'the card to buy plants is released in a full week');
  assert.equal(first.card.template_id, 'acquire.plant.greenhouse');
  const neededBy = first.card.slot_values['needed_by'];
  assert.ok(typeof neededBy === 'string' && first.day <= neededBy);
});
