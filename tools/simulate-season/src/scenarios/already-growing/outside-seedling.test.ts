import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema, type TaskFamily } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { stagePlantedOutFrom } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-06-01');
const LAST_DAY = calendarDay('2027-10-31');
const FAMILIES_PAST_PLANTING_OUT: readonly TaskFamily[] = ['harvest', 'prune.pinch'];

const crops = indexCropsBySlug(await loadValidatedCrops());
const tomato = crops.get('cherry-tomato');
assert.ok(tomato);

async function familiesFor(
  fields: Readonly<Record<string, unknown>>,
): Promise<ReadonlySet<TaskFamily>> {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(loaded);
  const space = {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({ ...planting, ...fields })),
  };
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(space, FIRST_DAY);
  const result = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(space),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: LAST_DAY,
  });
  return new Set(result.resolutions.map((entry) => entry.family));
}

await test('a seedling added as already growing in a bed is still asked to prune and pick', async () => {
  const fields = {
    source: 'seedling',
    status: 'active',
    current_stage_key: stagePlantedOutFrom(tomato, 'seedling'),
    stage_entered_on: FIRST_DAY,
    started_on: FIRST_DAY,
    raised_under_cover: false,
  };
  const families = await familiesFor(fields);
  for (const family of FAMILIES_PAST_PLANTING_OUT) assert.ok(families.has(family), family);
});
