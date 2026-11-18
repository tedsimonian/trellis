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

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { containerScreenModel } from './container-model';

const KALE = CROP_CATALOGUE['kale'];
const METRIC = { length: 'metric', temperature: 'celsius' } as const;
const DEEP_ENOUGH_CM = 60;
const TOO_SHALLOW_CM = 5;

assert.ok(KALE !== undefined);
const CROPS = new Map([['kale', KALE]]);

function pot(depthCm: number | undefined): Container {
  return containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    ...(depthCm === undefined ? {} : { depth_cm: depthCm }),
    ...planterSides('large', 'pot'),
    quantity: 1,
  });
}

function shallowRowsOf(container: Container): readonly string[] {
  const planting = {
    id: 'p1',
    container_id: 'c1',
    crop_slug: 'kale',
    quantity: 1,
    status: 'active',
    started_on: calendarDay('2027-04-10'),
    jobs_done: [],
    supply_marks: [],
  } as unknown as Planting;
  const space = {
    id: 's1',
    name: 'Balcony',
    containers: [container],
    plantings: [planting],
  } as unknown as GardenSpace;
  return containerScreenModel({ space, container }, CROPS, METRIC)
    .flatMap((group) => group.rows)
    .filter((row) => row.label.startsWith('Too shallow'))
    .map((row) => row.label);
}

void test('a container too shallow for a plant in it says so', () => {
  assert.deepEqual(shallowRowsOf(pot(TOO_SHALLOW_CM)), ['Too shallow for kale']);
});

void test('a deep enough container, or one with no depth said, says nothing', () => {
  assert.deepEqual(shallowRowsOf(pot(DEEP_ENOUGH_CM)), []);
  assert.deepEqual(shallowRowsOf(pot(undefined)), []);
});
