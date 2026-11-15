import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  DAYS_PER_WEEK,
  calendarDay,
  differenceInDays,
  forecastSchema,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(fixture);
const [template] = fixture.plantings;
assert.ok(template);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());

async function promiseAndPlan(cropSlug: string, sownOn: string) {
  const from = calendarDay(sownOn);
  const planting = {
    ...template,
    id: `planting-${cropSlug}`,
    crop_slug: cropSlug,
    cultivar: undefined,
    source: 'seed',
    status: 'planned',
    current_stage_key: 'sown',
    stage_entered_on: from,
    started_on: undefined,
    raised_under_cover: true,
  } as Planting;
  const space: GardenSpace = { ...fixture, plantings: [planting] };
  const { cell: climate } = await loadGuardedCell(space, from);
  const { resolutions } = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(space),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from,
    to: calendarDay('2027-06-30'),
  });
  const sowing = resolutions.find((entry) => entry.family === 'sow.indoor');
  const transplant = resolutions.find((entry) => entry.family === 'transplant');
  assert.ok(sowing?.on);
  assert.equal(sowing.on, sownOn);
  assert.ok(transplant);
  return {
    promised: sowing.task.slot_values['weeks_to_planting_out'],
    planned: Math.round(
      differenceInDays(sowing.task.window_start, transplant.task.window_start) / DAYS_PER_WEEK,
    ),
  };
}

void test('a cucumber sown indoors late is promised the weeks until the plan puts it out', async () => {
  const { promised, planned } = await promiseAndPlan('cucumber', '2027-04-19');
  assert.equal(promised, planned);
});

void test('a cantaloupe sown on the day its window opens is promised the weeks until the plan puts it out', async () => {
  const { promised, planned } = await promiseAndPlan('cantaloupe', '2027-03-22');
  assert.equal(promised, planned);
});
