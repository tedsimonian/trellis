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
import { plantCountFor } from '@trellis/task-engine';

import { countsFor, fullRowsIn, plantingsFor, roomForPicks, unplacedIn } from './add-planting';
import type { Shortlist, ShortlistRow } from './shortlist/shortlist';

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

const SHALLOW_POT = containerSchema.parse({
  id: 'c1',
  kind: 'container',
  type: 'pot',
  label: 'Pot',
  depth_cm: 10,
  ...planterSides('large', 'pot'),
  quantity: 1,
});

function kaleInShallowPot(counts: ReadonlyMap<string, number>) {
  const space = {
    id: 's1',
    name: 'Balcony',
    exposure: 'full_sun',
    containers: [SHALLOW_POT],
    plantings: [],
  } as unknown as GardenSpace;
  const row = {
    crop: KALE,
    reason: '',
    report: { verdicts: [] },
    struggle: null,
  } as unknown as ShortlistRow;
  const shortlist = { offered: [row], fits: [], struggles: [] } as unknown as Shortlist;
  const input = { space, picks: ['kale'], shortlist, container: SHALLOW_POT };
  return {
    shown: countsFor(input)[0]?.suggested,
    saved: plantingsFor({ ...input, today: TODAY, counts }).plantings[0]?.quantity,
  };
}

void test('a crop grown anyway in a pot too shallow saves the one plant shown, not the area count', () => {
  assert.ok(plantCountFor({ container: SHALLOW_POT, crop: KALE, sharing: 1 }) > 1);
  assert.deepEqual(kaleInShallowPot(new Map()), { shown: 1, saved: 1 });
});

void test('the number the gardener says is the number saved', () => {
  assert.equal(kaleInShallowPot(new Map([['kale', 5]])).saved, 5);
});

const BOX = containerSchema.parse({
  id: 'c1',
  kind: 'container',
  type: 'tub',
  label: 'Planter 1',
  depth_cm: 30,
  ...planterSides('medium', 'tub'),
  quantity: 1,
});

const SECOND_BOX = { ...BOX, id: 'c2', label: 'Planter 2' };

function rowOf(slug: string): ShortlistRow {
  const crop = CROP_CATALOGUE[slug];
  return { crop, reason: '', report: { verdicts: [] }, struggle: null } as unknown as ShortlistRow;
}

function twoPlanters(picks: readonly string[]) {
  const space = {
    id: 's1',
    name: 'Balcony',
    exposure: 'full_sun',
    containers: [BOX, SECOND_BOX],
    plantings: [],
  } as unknown as GardenSpace;
  const shortlist = {
    offered: picks.map(rowOf),
    fits: [],
    struggles: [],
  } as unknown as Shortlist;
  return countsFor({ space, picks, shortlist });
}

void test('picks spread over the planters instead of piling into one', () => {
  const placed = twoPlanters(['kale', 'lettuce', 'swiss-chard', 'parsley']);
  assert.ok(placed.length >= 3);
  const byPlanter = new Set(placed.map((pick) => pick.container.id));
  assert.equal(byPlanter.size, 2);
});

void test('no pick is suggested more than the room its planter has', () => {
  for (const pick of twoPlanters(['kale', 'lettuce', 'swiss-chard', 'parsley', 'bush-bean'])) {
    assert.ok(pick.room !== null && pick.room.count > 0);
    assert.ok(pick.suggested <= pick.room.count);
  }
});
