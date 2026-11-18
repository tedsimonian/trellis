import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  defaultUnitPreferences,
  formatIsoDate,
  parseIsoDate,
  positiveInt,
  readForecast,
  type Container,
  type GardenSpace,
  type Planting,
  type Task,
} from '@trellis/domain';
import { loadSpaceFile } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const FIRST_DAY = calendarDay('2027-03-15');

const alone = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
const [firstContainer] = alone.containers;
const [firstPlanting] = alone.plantings;
assert.ok(firstContainer && firstPlanting);
const tomato: Planting = firstPlanting;
const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const forecast = readForecast(recording);
const crops = await loadCropIndex();
const climate = await loadClimate(alone, FIRST_DAY);
const units = defaultUnitPreferences(alone.location.country);

const planter: Container = {
  ...firstContainer,
  kind: 'container',
  type: 'pot',
  label: 'Planter 2',
  depth_cm: 25,
  volume_l: 20,
  quantity: positiveInt(1),
};

const indoorKale: GardenSpace = {
  ...alone,
  exposure: 'indoor',
  containers: [planter],
  plantings: [
    {
      ...tomato,
      crop_slug: 'kale',
      container_id: planter.id,
      quantity: positiveInt(5),
      source: 'seed',
      status: 'active',
      current_stage_key: 'germinated',
      stage_entered_on: FIRST_DAY,
      started_on: FIRST_DAY,
      raised_under_cover: true,
    },
  ],
};

function releasedOn(space: GardenSpace, offset: number): readonly Task[] {
  const today = calendarDay(formatIsoDate(addDays(parseIsoDate(FIRST_DAY), offset)));
  return runDay({
    at: parseIsoDate(today),
    today,
    units,
    space,
    crops,
    climate,
    forecast,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  }).tasks;
}

void test('indoor kale is not potted on before it moves to its planter', () => {
  const tasks = Array.from({ length: 60 }, (_, offset) => releasedOn(indoorKale, offset)).flat();
  assert.equal(tasks.filter((task) => task.template_id.startsWith('pot_on')).length, 0);
});
