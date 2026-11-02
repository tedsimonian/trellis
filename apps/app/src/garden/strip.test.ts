import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type ClimateCell, type GardenSpace, type Planting } from '@trellis/domain';

import type { Garden } from './garden';
import { gardenStrip } from './strip';

const TODAY = calendarDay('2027-06-20');

function planting(id: string, containerId: string, fields: Record<string, unknown>): Planting {
  return {
    id,
    container_id: containerId,
    crop_slug: 'radish',
    quantity: 1,
    status: 'active',
    current_stage_key: 'vegetative',
    stage_entered_on: TODAY,
    started_on: TODAY,
    jobs_done: [],
    supply_marks: [],
    ...fields,
  } as unknown as Planting;
}

function gardenOf(plantings: readonly Planting[], resting = false): Garden {
  const space = {
    id: 's1',
    name: 'Balcony',
    ...(resting ? { resting_since: TODAY } : {}),
    containers: [
      { id: 'c1', kind: 'container', label: 'Pot', quantity: 2 },
      { id: 'c2', kind: 'plot', label: 'Bed', quantity: 1 },
    ],
    plantings,
  } as unknown as GardenSpace;
  const crops = new Map(
    ['radish', 'lettuce'].map((slug) => [
      slug,
      {
        slug,
        common_name: slug === 'radish' ? 'Radish' : 'Lettuce',
        appearance: { crop_part: '#B02A3A' },
      } as unknown as CropRecord,
    ]),
  );
  return { spaces: [space], crops, climate: {} as unknown as ClimateCell };
}

void test('each planter shows its plant at the stage the gardener last confirmed', () => {
  const pots = gardenStrip(
    gardenOf([
      planting('p1', 'c1', { current_stage_key: 'harvest' }),
      planting('p2', 'c2', { crop_slug: 'lettuce', current_stage_key: 'germinated' }),
    ]),
  );
  assert.deepEqual(
    pots.map((pot) => [pot.plantingId, pot.cropName, pot.stage, pot.count]),
    [
      ['p1', 'Radish', 'Ready', 2],
      ['p2', 'Lettuce', 'Up', 1],
    ],
  );
});

void test('each pot is drawn in the shape of its stage, tinted by its crop', () => {
  const pots = gardenStrip(
    gardenOf([
      planting('p1', 'c1', { current_stage_key: 'sown' }),
      planting('p2', 'c2', { current_stage_key: 'harvest' }),
    ]),
  );
  assert.deepEqual(
    pots.map((pot) => [pot.shape, pot.tint]),
    [
      ['seed', '#B02A3A'],
      ['fruit', '#B02A3A'],
    ],
  );
});

void test('a planter with an ended plant shows the one still growing, and a bare planter shows nothing', () => {
  const pots = gardenStrip(
    gardenOf([
      planting('p1', 'c1', { status: 'failed' }),
      planting('p2', 'c1', { status: 'planned', current_stage_key: 'sown' }),
      planting('p3', 'c1', { current_stage_key: 'seedling' }),
      planting('p4', 'c2', { status: 'harvested' }),
    ]),
  );
  assert.deepEqual(
    pots.map((pot) => [pot.plantingId, pot.stage]),
    [['p3', 'Seedling']],
  );
});

void test('a plant not yet sown reads Planned, not Sown', () => {
  const pots = gardenStrip(gardenOf([planting('p1', 'c1', { status: 'planned' })]));
  assert.deepEqual(
    pots.map((pot) => [pot.stage, pot.planned]),
    [['Planned', true]],
  );
});

void test('a resting space draws no pots', () => {
  assert.deepEqual(gardenStrip(gardenOf([planting('p1', 'c1', {})], true)), []);
});
