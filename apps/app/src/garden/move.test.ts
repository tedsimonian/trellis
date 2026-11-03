import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  containerSchema,
  planterSides,
  type Container,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { capacityFor } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { countThatFits, moveToScreen } from './move';

const TODAY = calendarDay('2027-04-10');
const KALE = CROP_CATALOGUE['kale'];
const METRIC = { length: 'metric', temperature: 'celsius' } as const;

function pot(id: string): Container {
  return containerSchema.parse({
    id,
    kind: 'container',
    type: 'pot',
    label: id,
    depth_cm: 30,
    ...planterSides('large', 'pot'),
    quantity: 1,
  });
}

function planting(id: string, containerId: string, quantity: number): Planting {
  return {
    id,
    container_id: containerId,
    crop_slug: 'kale',
    quantity,
    status: 'active',
    started_on: TODAY,
    jobs_done: [],
    supply_marks: [],
  } as unknown as Planting;
}

function spaceWith(plantings: readonly Planting[]): GardenSpace {
  return {
    id: 's1',
    name: 'Balcony',
    containers: [pot('c1'), pot('c2'), pot('c3')],
    plantings,
  } as unknown as GardenSpace;
}

assert.ok(KALE !== undefined);
const WHOLE_POT = capacityFor({ container: pot('c1'), crop: KALE, sharing: 1 }).count;

function crowd(containerId: string): readonly Planting[] {
  return Array.from({ length: WHOLE_POT }, (_, at) =>
    planting(`${containerId}-${String(at)}`, containerId, 1),
  );
}

void test('a full container is not offered as suited', () => {
  const moving = planting('p1', 'c1', 1);
  const space = spaceWith([moving, ...crowd('c3')]);
  const ids = moveToScreen(space, moving, KALE, METRIC).choices.map((choice) => choice.containerId);
  assert.deepEqual(ids, ['c1', 'c2']);
});

void test('a move says nothing suits when every other container is full', () => {
  const moving = planting('p1', 'c1', 1);
  const space = spaceWith([moving, ...crowd('c1'), ...crowd('c2'), ...crowd('c3')]);
  const screen = moveToScreen(space, moving, KALE, METRIC);
  assert.notEqual(screen.reason, null);
  assert.equal(screen.choices.length, 3);
});

void test('a move carries only as many plants as the container has room for', () => {
  const moving = planting('p1', 'c1', WHOLE_POT + 2);
  const space = spaceWith([moving]);
  assert.equal(countThatFits(space, moving, KALE, 'c2'), WHOLE_POT);
  assert.equal(countThatFits(space, planting('p1', 'c1', 1), KALE, 'c2'), null);
});
