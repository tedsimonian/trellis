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
import { moveToScreenModel, suitedBy } from './move';

const TODAY = calendarDay('2027-04-10');
const KALE = CROP_CATALOGUE['kale'];
const METRIC = { length: 'metric', temperature: 'celsius' } as const;

const DEEP_ENOUGH_CM = 30;
const TOO_SHALLOW_FOR_KALE_CM = 10;

function pot(id: string, depthCm = DEEP_ENOUGH_CM): Container {
  return containerSchema.parse({
    id,
    kind: 'container',
    type: 'pot',
    label: id,
    depth_cm: depthCm,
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

function spaceWith(
  plantings: readonly Planting[],
  containers: readonly Container[] = [pot('c1'), pot('c2'), pot('c3')],
): GardenSpace {
  return {
    id: 's1',
    name: 'Balcony',
    containers,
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

void test('a full container is listed, marked as having no room, and cannot be chosen', () => {
  const moving = planting('p1', 'c1', 1);
  const space = spaceWith([moving, ...crowd('c3')]);
  const choices = moveToScreenModel(space, space, moving, KALE, METRIC).choices;
  assert.deepEqual(
    choices.map((choice) => choice.containerId),
    ['c1', 'c2', 'c3'],
  );
  assert.deepEqual(
    choices.map((choice) => choice.available),
    [true, true, false],
  );
  assert.ok(choices[2]?.caption?.endsWith('No room'));
});

void test('a move says nothing suits when every other container is full', () => {
  const moving = planting('p1', 'c1', 1);
  const space = spaceWith([moving, ...crowd('c1'), ...crowd('c2'), ...crowd('c3')]);
  const screen = moveToScreenModel(space, space, moving, KALE, METRIC);
  assert.notEqual(screen.reason, null);
  assert.equal(screen.choices.length, 3);
  assert.ok(screen.choices.every((choice) => choice.standing || !choice.available));
});

void test('a container with room for only some of the plants says how many and cannot be chosen', () => {
  const moving = planting('p1', 'c1', WHOLE_POT + 2);
  const space = spaceWith([moving]);
  assert.deepEqual(suitedBy(space, moving, KALE), []);
  const room = moveToScreenModel(space, space, moving, KALE, METRIC).choices.find(
    (choice) => choice.containerId === 'c2',
  );
  assert.ok(
    room?.caption?.endsWith(
      `Needs ${String(WHOLE_POT + 2)}, room for ${String(WHOLE_POT)}. Lower how many to move it.`,
    ),
  );
  assert.equal(room?.available, false);
});

void test('the containers that take the whole planting come first, then the most room', () => {
  const moving = planting('p1', 'c1', WHOLE_POT);
  const space = spaceWith([moving, ...crowd('c2').slice(0, 1)]);
  const ids = moveToScreenModel(space, space, moving, KALE, METRIC).choices.map(
    (choice) => choice.containerId,
  );
  assert.deepEqual(ids, ['c1', 'c3', 'c2']);
});

void test('an empty pot too shallow for the crop says it does not suit, not that it is full', () => {
  const moving = planting('p1', 'c1', 1);
  const space = spaceWith([moving], [pot('c1'), pot('c2', TOO_SHALLOW_FOR_KALE_CM), pot('c3')]);
  const screen = moveToScreenModel(space, space, moving, KALE, METRIC);
  const shallow = screen.choices.find((choice) => choice.containerId === 'c2');
  assert.ok(shallow?.caption?.endsWith("Doesn't suit it"));
  assert.equal(shallow?.available, false);
  assert.equal(screen.reason, null);
});

void test('a pot that does not suit the crop cannot be picked even when nothing that suits has room', () => {
  const moving = planting('p1', 'c1', WHOLE_POT + 1);
  const space = spaceWith(
    [moving, ...crowd('c3')],
    [pot('c1'), pot('c2', TOO_SHALLOW_FOR_KALE_CM), pot('c3')],
  );
  const screen = moveToScreenModel(space, space, moving, KALE, METRIC);
  const shallow = screen.choices.find((choice) => choice.containerId === 'c2');
  const full = screen.choices.find((choice) => choice.containerId === 'c3');
  assert.ok(shallow?.caption?.endsWith("Doesn't suit it"));
  assert.equal(shallow?.available, false);
  assert.equal(full?.available, false);
  assert.equal(screen.reason, 'None of these can take it. Add a container to move it.');
});
