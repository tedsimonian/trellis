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
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
assert.ok(bed);
const [firstContainer] = bed.containers;
const [firstPlanting] = bed.plantings;
assert.ok(firstContainer && firstPlanting);
const sideBed: Container = firstContainer;
const radish: Planting = firstPlanting;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast(recording);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, FIRST_DAY);
const units = defaultUnitPreferences(bed.location.country);

const days = Array.from({ length: 120 }, (_, index) =>
  calendarDay(formatIsoDate(addDays(parseIsoDate(FIRST_DAY), index))),
);

const PLANTERS_IN_A_GROUP = 3;

function sowingTaskIn(
  label: string,
  seeds: number,
  planterCount = PLANTERS_IN_A_GROUP,
): { card_body: string; instructions: string } {
  const planters: Container = {
    ...sideBed,
    kind: 'container',
    type: 'pot',
    label,
    depth_cm: 20,
    volume_l: 10,
    quantity: positiveInt(planterCount),
  };
  const space: GardenSpace = {
    ...bed,
    containers: [planters],
    plantings: [
      {
        ...radish,
        container_id: planters.id,
        quantity: positiveInt(seeds),
        status: 'planned',
        current_stage_key: 'sown',
        stage_entered_on: FIRST_DAY,
        raised_under_cover: false,
      },
    ],
  };
  for (const today of days) {
    const outcome = runDay({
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
    });
    const sowing = outcome.tasks.find((task) => task.template_id.startsWith('sow.direct'));
    if (sowing !== undefined) return sowing;
  }
  assert.fail('the radish is never sown');
}

function sowingCardIn(label: string, seeds: number, planterCount?: number): string {
  return sowingTaskIn(label, seeds, planterCount).card_body;
}

void test('a planter with its default name is called one of your pots', () => {
  assert.match(sowingCardIn('Pot', 1), /^Sow seeds in one of your pots, /);
  assert.match(sowingCardIn('Pot 1', 1), /^Sow seeds in one of the pots in your Pot 1, /);
  assert.match(sowingCardIn('Pot', 2), /^Sow seeds in each of 2 pots, /);
});

void test('a numbered planter group sown whole is counted as the group', () => {
  assert.match(sowingCardIn('Pot 1', 2, 2), /^Sow seeds in both pots in Pot 1, /);
  assert.match(sowingCardIn('Pot 1', 3), /^Sow seeds in the 3 pots in Pot 1, /);
});

void test('a numbered planter group sown in part says how many of its planters', () => {
  assert.match(sowingCardIn('Pot 1', 2), /^Sow seeds in each of 2 pots in Pot 1, /);
});

void test('a planter the gardener named keeps its name', () => {
  assert.match(sowingCardIn('Balcony pots', 1), /^Sow seeds in one pot in your Balcony pots, /);
  assert.match(
    sowingCardIn('Balcony pots', 2),
    /^Sow seeds in each of 2 pots in your Balcony pots, /,
  );
});

void test('seeds sown across several planters are thinned in each one', () => {
  const several = sowingTaskIn('Pot', 6);
  assert.match(several.card_body, /thin to 2 seedlings in each\.$/);
  assert.match(several.instructions, /thin to 2 seedlings in each\./);
  const one = sowingTaskIn('Pot', 1);
  assert.match(one.card_body, /thin to 1 seedling\.$/);
  assert.doesNotMatch(one.instructions, /in each/);
});
