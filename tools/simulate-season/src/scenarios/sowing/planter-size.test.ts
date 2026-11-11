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
import { familyOf, plantsPerContainerFor, templateIdOf } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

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
    .filter((entry) => familyOf(templateIdOf(entry.task)) === 'acquire')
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

function pottingMixCard(
  volumeL: number,
  quantity: number,
  units: { readonly length: 'metric' | 'imperial'; readonly temperature: 'celsius' | 'fahrenheit' },
  label = 'Pot',
) {
  const pots: Container = {
    ...pot('medium'),
    label,
    volume_l: volumeL,
    growing_medium: undefined,
    already_filled: false,
    quantity,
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
    units,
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
  return card.task;
}

function pottingMixBody(
  volumeL: number,
  quantity: number,
  units: { readonly length: 'metric' | 'imperial'; readonly temperature: 'celsius' | 'fahrenheit' },
): string {
  return pottingMixCard(volumeL, quantity, units).card_body;
}

const IMPERIAL = { length: 'imperial', temperature: 'fahrenheit' } as const;
const METRIC = { length: 'metric', temperature: 'celsius' } as const;

await test('the potting-mix card names every pot it fills, in a whole amount', () => {
  assert.match(pottingMixBody(31.4, 2, IMPERIAL), /^About 17 gallons of .+ to fill your pots\./);
});

await test('six small pots read as one gallon in all, not one gallon each', () => {
  assert.match(pottingMixBody(0.6, 6, IMPERIAL), /^About 1 gallon of .+ to fill your pots\./);
});

await test('twelve small pots read as their whole 17 liters, not 12', () => {
  assert.match(pottingMixBody(1.4, 12, METRIC), /^About 17 liters of .+ to fill your pots\./);
});

await test('a numbered group of three says how many pots its potting mix fills', () => {
  const card = pottingMixCard(31.8, 3, IMPERIAL, 'Pot 2');
  assert.match(card.card_body, /^About 25 gallons of .+ to fill all 3 pots in your Pot 2\./);
  assert.match(card.headline, /^Get potting mix for (the .+ pots|your pots)$/);
});
