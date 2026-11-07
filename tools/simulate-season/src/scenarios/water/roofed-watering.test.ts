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
const planting: Planting = {
  ...tomato,
  status: 'active',
  current_stage_key: 'fruiting',
  stage_entered_on: calendarDay('2027-07-01'),
};
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const { cell: climate } = await loadGuardedCell(fixture, calendarDay(FIRST));
const crops = indexCropsBySlug(await loadValidatedCrops());

function season(shade: GardenSpace['shade_level']) {
  const space: GardenSpace = { ...fixture, plantings: [planting], shade_level: shade };
  const result = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(space),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: calendarDay(FIRST),
    to: calendarDay(LAST),
  });
  return {
    waterings: result.resolutions.filter((entry) => entry.family === 'water.outdoor'),
    rainHolds: result.held.filter((entry) => entry.note?.kind === 'rain_covers_watering'),
  };
}

await test('rain holds a watering in the open', () => {
  assert.ok(season('none').rainHolds.length > 0);
});

await test('a space under a roof is never held for rain', () => {
  assert.equal(season('heavy').rainHolds.length, 0);
});

await test('a watering card under a roof names no rain', () => {
  const { waterings } = season('heavy');
  assert.ok(waterings.length > 0);
  for (const { task } of waterings) {
    assert.match(task.template_id, /\.covered$/);
    assert.doesNotMatch(`${task.card_body} ${task.instructions}`, /rain|dry day/i);
  }
});
