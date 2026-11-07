import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema, type GardenSpace, type Planting } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST = '2027-07-05';
const LAST = '2027-07-25';

const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(fixture);
const [tomato] = fixture.plantings;
assert.ok(tomato);
const base: Planting = tomato;
const bedSpace: GardenSpace = fixture;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const { cell: climate } = await loadGuardedCell(fixture, calendarDay(FIRST));
const crops = indexCropsBySlug(await loadValidatedCrops());

function wateringsOf(cropSlug: string, stage: Planting['current_stage_key']) {
  const planting: Planting = {
    ...base,
    id: `${cropSlug}-in-the-bed`,
    crop_slug: cropSlug,
    status: 'active',
    current_stage_key: stage,
    stage_entered_on: calendarDay('2027-07-01'),
  };
  const space: GardenSpace = { ...bedSpace, plantings: [planting] };
  const result = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(bedSpace),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: calendarDay(FIRST),
    to: calendarDay(LAST),
  });
  return result.resolutions.filter((entry) => entry.family === 'water.outdoor');
}

for (const slug of ['mustard', 'cosmos', 'celosia', 'sunflower']) {
  await test(`${slug} in a bed is watered although its own water figure is low confidence`, () => {
    assert.ok(wateringsOf(slug, 'vegetative').length > 0);
  });
}

await test('a crop with a trusted water figure is still watered', () => {
  assert.ok(wateringsOf('cherry-tomato', 'fruiting').length > 0);
});
