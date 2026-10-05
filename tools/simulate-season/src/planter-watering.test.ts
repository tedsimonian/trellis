import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  forecastSchema,
  type Container,
  TASK_VOLUME_CAPS,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { mixDepthCm, planterCadenceDays, plantingIdsWateredBy } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason, type Resolution } from './simulate.js';

const FIRST = '2027-07-05';
const LAST = '2027-07-25';

const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(fixture);
const [bed] = fixture.containers;
const [tomato] = fixture.plantings;
assert.ok(bed && tomato);
const base: Planting = tomato;
const plain: Container = bed;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const { cell: climate } = await loadGuardedCell(fixture, calendarDay(FIRST));
const crops = indexCropsBySlug(await loadValidatedCrops());

function planter(id: string, depthCm: number): Container {
  return {
    ...plain,
    id,
    kind: 'container',
    type: 'pot',
    label: id,
    depth_cm: depthCm,
    volume_l: 20,
    length_cm: 30,
    width_cm: 30,
  };
}

function growing(id: string, containerId: string, stage: Planting['current_stage_key']) {
  return {
    ...base,
    id,
    container_id: containerId,
    status: 'active' as const,
    current_stage_key: stage,
    stage_entered_on: calendarDay('2027-07-01'),
  };
}

function wateringsIn(
  planters: Container[],
  stage: Planting['current_stage_key'] = 'fruiting',
  timeBudget: 'hour_plus' | null = 'hour_plus',
): readonly Resolution[] {
  const space: GardenSpace = {
    ...fixture,
    containers: planters,
    plantings: planters.map((one) => growing(`tomato-in-${one.id}`, one.id, stage)),
  };
  const result = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(fixture),
    timeBudget,
    behaviour: 'diligent',
    seed: 'trellis',
    from: calendarDay(FIRST),
    to: calendarDay(LAST),
  });
  return result.resolutions.filter((entry) => entry.family.startsWith('water.'));
}

await test('a 5 cm tray is watered more often than a 45 cm pot of the same crop and stage', () => {
  const tray = wateringsIn([planter('tray', 5)]);
  const pot = wateringsIn([planter('pot', 45)]);
  assert.ok(pot.length > 0);
  assert.ok(
    tray.length > pot.length,
    `${String(tray.length)} tray cards, ${String(pot.length)} pot cards`,
  );
});

await test('a pot as deep as a bed keeps the stage cadence', () => {
  assert.equal(planterCadenceDays(3, 45), 3);
  assert.equal(planterCadenceDays(3, 30), 3);
  assert.equal(planterCadenceDays(3, 15), 2);
  assert.equal(planterCadenceDays(3, 5), 1);
  assert.equal(planterCadenceDays(3, null), 3);
});

await test('a depth the gardener did not give is read from the volume and footprint, or not at all', () => {
  assert.equal(mixDepthCm({ volume_l: 9, length_cm: 30, width_cm: 30 }), 10);
  assert.equal(mixDepthCm({ volume_l: 9 }), null);
  assert.equal(mixDepthCm({ depth_cm: 12, volume_l: 9 }), 12);
});

await test('every planter due is watered on one card, so the space cap still holds', () => {
  const trays = ['tray-one', 'tray-two', 'tray-three', 'tray-four'].map((id) => planter(id, 5));
  const watered = wateringsIn(trays, 'germinated', null);
  assert.ok(watered.length > 0);
  const perDay = new Map<string, number>();
  for (const entry of watered) {
    perDay.set(entry.releasedOn, (perDay.get(entry.releasedOn) ?? 0) + 1);
    assert.equal(plantingIdsWateredBy(entry.task).length, trays.length);
  }
  assert.ok([...perDay.values()].every((count) => count === 1));
  assert.ok(trays.length > TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
});
