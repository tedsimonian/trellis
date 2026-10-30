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
  type Container,
  type GardenSpace,
  type Planting,
  type Task,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-15');

const [alone] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(alone);
const [firstContainer] = alone.containers;
const [firstPlanting] = alone.plantings;
assert.ok(firstContainer && firstPlanting);
const tomato: Planting = firstPlanting;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast(recording);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(alone, FIRST_DAY);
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

function indoorKaleAt(
  stage: 'germinated' | 'seedling',
  planters: Container = planter,
  plants = 5,
): GardenSpace {
  return {
    ...alone,
    exposure: 'indoor',
    containers: [planters],
    plantings: [
      {
        ...tomato,
        crop_slug: 'kale',
        container_id: planters.id,
        quantity: positiveInt(plants),
        source: 'seed',
        status: 'active',
        current_stage_key: stage,
        stage_entered_on: FIRST_DAY,
        started_on: FIRST_DAY,
        raised_under_cover: true,
      },
    ],
  };
}

function moveInto(space: GardenSpace): Task {
  const tasks = Array.from({ length: 60 }, (_, offset) => releasedOn(space, offset)).flat();
  const move = tasks.find((task) => task.template_id.startsWith('transplant.'));
  assert.ok(move, 'the kale is moved into its planter');
  return move;
}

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
    answered: new Set(),
    unanswered: [],
    releasedThisWeek: 0,
  }).tasks;
}

void test('indoor kale is not potted on before it moves to its planter', () => {
  const tasks = Array.from({ length: 60 }, (_, offset) =>
    releasedOn(indoorKaleAt('germinated'), offset),
  ).flat();
  assert.equal(tasks.filter((task) => task.template_id.startsWith('pot_on')).length, 0);
});

void test('the move into a single planter does not say "in each"', () => {
  assert.doesNotMatch(moveInto(indoorKaleAt('seedling')).card_body, /in each/);
});

void test('the move into several full planters says how many go in each', () => {
  const pots: Container = { ...planter, label: 'Pot', quantity: positiveInt(3) };
  assert.match(
    moveInto(indoorKaleAt('seedling', pots, 6)).card_body,
    /^Into each of 3 pots, 2 plants,/,
  );
});

void test('the move never names more planters than the gardener has', () => {
  const pots: Container = { ...planter, label: 'Pot', quantity: positiveInt(3) };
  assert.match(moveInto(indoorKaleAt('seedling', pots, 30)).card_body, /^Into each of 3 pots, /);
});
