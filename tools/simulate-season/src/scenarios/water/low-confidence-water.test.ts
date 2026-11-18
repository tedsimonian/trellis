import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type GardenSpace, type Planting } from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';

import { simulateSeason } from '../../simulate.js';
import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const FIRST = '2027-07-05';
const LAST = '2027-07-25';

const fixture = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
const [tomato] = fixture.plantings;
assert.ok(tomato);
const base: Planting = tomato;
const bedSpace: GardenSpace = fixture;
const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const climate = await loadClimate(fixture, calendarDay(FIRST));
const crops = await loadCropIndex();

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
