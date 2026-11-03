import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  forecastSchema,
  planterSides,
  type Container,
  type GardenSpace,
  type PlanterSize,
  type Planting,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { familyOf, plantsPerContainerFor } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from './simulate.js';

const FIRST = calendarDay('2027-03-01');
const LAST = calendarDay('2027-04-20');

const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(fixture);
const [bed] = fixture.containers;
const [tomato] = fixture.plantings;
assert.ok(bed && tomato);
const base: Planting = tomato;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const { cell: climate } = await loadGuardedCell(fixture, FIRST);
const crops = indexCropsBySlug(await loadValidatedCrops());
const radish = crops.get('radish');
assert.ok(radish);

function pot(size: PlanterSize | null): Container {
  return {
    ...bed,
    volume_l: undefined,
    id: 'pot',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    quantity: 1,
    ...(size === null ? {} : planterSides(size, 'pot')),
  } as Container;
}

function seedCardsFor(container: Container): readonly number[] {
  const planting: Planting = {
    ...base,
    id: 'radish-in-pot',
    container_id: container.id,
    crop_slug: 'radish',
    quantity: plantsPerContainerFor({ container, crop: radish, sharing: 1 }),
  };
  const space: GardenSpace = { ...fixture, containers: [container], plantings: [planting] };
  const result = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(fixture),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST,
    to: LAST,
  });
  return result.resolutions
    .filter((entry) => familyOf(entry.task.template_id) === 'acquire')
    .map((entry) => Number(entry.task.slot_values['plant_count']));
}

await test('a sized planter gets a seed card for every plant it holds', () => {
  const unsized = seedCardsFor(pot(null));
  const medium = seedCardsFor(pot('medium'));
  assert.ok(unsized.length > 0);
  assert.ok(medium.length > 0);
  assert.ok(unsized.every((count) => count === 1));
  assert.ok(medium.every((count) => count > 1));
});

await test('the potting-mix card says what each pot takes, in a whole amount', () => {
  const pots: Container = {
    ...pot('medium'),
    volume_l: 31.4,
    growing_medium: undefined,
    already_filled: false,
    quantity: 2,
  } as Container;
  const planting: Planting = {
    ...base,
    id: 'radish-in-pots',
    container_id: pots.id,
    crop_slug: 'radish',
  };
  const result = simulateSeason({
    spaces: [{ ...fixture, containers: [pots], plantings: [planting] }],
    crops,
    climate,
    recording,
    units: { length: 'imperial', temperature: 'fahrenheit' },
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST,
    to: LAST,
  });
  const card = result.resolutions.find((entry) =>
    entry.task.template_id.startsWith('acquire.growing_medium'),
  );
  assert.ok(card, 'no potting-mix card was made');
  assert.match(card.task.card_body, /^About 8 gallons each of .+ to fill your pots\./);
});
