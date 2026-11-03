import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  containerSchema,
  planterSides,
  type GardenSpace,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { fullRowsIn, roomForPicks, unplacedIn } from './add-planting';
import type { Shortlist, ShortlistRow } from './shortlist';

const TODAY = calendarDay('2027-04-10');
const KALE = CROP_CATALOGUE['kale'];

const POT = containerSchema.parse({
  id: 'c1',
  kind: 'container',
  type: 'pot',
  label: 'Pot',
  depth_cm: 30,
  ...planterSides('large', 'pot'),
  quantity: 1,
});

function planting(id: string, status: PlantingStatus): Planting {
  return {
    id,
    container_id: 'c1',
    crop_slug: 'kale',
    quantity: 4,
    status,
    started_on: TODAY,
    jobs_done: [],
    supply_marks: [],
  } as unknown as Planting;
}

function roomWith(plantings: readonly Planting[]): number | undefined {
  const space = {
    id: 's1',
    name: 'Balcony',
    containers: [POT],
    plantings,
  } as unknown as GardenSpace;
  const row = { crop: KALE, reason: '', report: {}, struggle: null } as unknown as ShortlistRow;
  const shortlist = { offered: [row], fits: [], struggles: [] } as unknown as Shortlist;
  return roomForPicks({ space, picks: ['kale'], shortlist }).get('kale')?.count;
}

void test('finished plantings leave the room to the new one', () => {
  const empty = roomWith([]);
  assert.ok(empty !== undefined && empty > 1);
  for (const status of ['harvested', 'failed', 'removed'] as const) {
    assert.equal(roomWith([planting('p1', status)]), empty, status);
  }
});

void test('plantings still in the planter share its room', () => {
  const empty = roomWith([]);
  assert.ok(empty !== undefined);
  for (const status of ['planned', 'active', 'overwintering', 'dormant'] as const) {
    const shared = roomWith([planting('p1', status)]);
    assert.ok(shared !== undefined && shared < empty, status);
  }
});

void test('with the only deep container full, no container is picked', () => {
  const tiny = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 30,
    ...planterSides('small', 'pot'),
    quantity: 1,
  });
  const row = { crop: KALE, reason: '', report: {}, struggle: null } as unknown as ShortlistRow;
  const shortlist = { offered: [row], fits: [], struggles: [] } as unknown as Shortlist;
  const space = (held: readonly Planting[]): GardenSpace =>
    ({ id: 's1', name: 'Balcony', containers: [tiny], plantings: held }) as unknown as GardenSpace;
  const roomy = space([]);
  assert.equal(
    roomForPicks({ space: roomy, picks: ['kale'], shortlist }).get('kale')?.container.id,
    'c1',
  );
  assert.deepEqual(unplacedIn(roomy, ['kale'], shortlist), []);
  assert.deepEqual(fullRowsIn(roomy, shortlist), []);
  const crowd = Array.from({ length: 40 }, (_, index) => planting(`p${index}`, 'active'));
  const crowded = space(crowd);
  assert.equal(roomForPicks({ space: crowded, picks: ['kale'], shortlist }).get('kale'), undefined);
  assert.deepEqual(
    unplacedIn(crowded, ['kale'], shortlist).map((pick) => pick.reason),
    ['every_container_full'],
  );
  assert.deepEqual(fullRowsIn(crowded, shortlist), ['kale']);
});
