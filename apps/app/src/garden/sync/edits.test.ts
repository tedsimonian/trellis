import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type GardenSpace, type Planting } from '@trellis/domain';

import { editsOwed } from './edits';
import type { GardenEdit } from '../../model/garden-edit';
import { knownAfter, NOTHING_PUBLISHED } from './published-fields';

const TODAY = calendarDay('2027-06-20');

const growing = {
  id: 'p1',
  container_id: 'c1',
  crop_slug: 'tomato',
  quantity: 1,
  status: 'active',
  current_stage_key: 'vegetative',
  stage_entered_on: TODAY,
  started_on: TODAY,
  last_watered_on: TODAY,
  jobs_done: [{ template_id: 'support.stake', on: TODAY }],
  supply_marks: [],
  hardening_off_days_done: 0,
  empty_handed_pickings: 0,
} as unknown as Planting;

function spaceWith(plantings: readonly Planting[]): readonly GardenSpace[] {
  return [
    {
      id: 's1',
      name: 'Bed',
      containers: [{ id: 'c1', label: 'Bed', quantity: 1 }],
      plantings,
    } as unknown as GardenSpace,
  ];
}

function owedAfterSending(
  was: readonly GardenSpace[],
  now: readonly GardenSpace[],
): readonly GardenEdit[] {
  const known = knownAfter(was, NOTHING_PUBLISHED, editsOwed(was, NOTHING_PUBLISHED));
  return editsOwed(now, knownAfter(now, known, []));
}

function kindsOf(edits: readonly GardenEdit[]): readonly string[] {
  return edits.map((edit) => edit.kind).sort();
}

void test('a watering is sent forward to the account', () => {
  const watered = { ...growing, last_watered_on: calendarDay('2027-06-21') } as Planting;
  assert.deepEqual(kindsOf(owedAfterSending(spaceWith([growing]), spaceWith([watered]))), [
    'watered',
  ]);
});

void test('a resowing does not put the plant back to planned on the account', () => {
  const resown = {
    ...growing,
    status: 'planned',
    started_on: undefined,
    current_stage_key: 'sown',
  } as unknown as Planting;
  assert.deepEqual(kindsOf(owedAfterSending(spaceWith([growing]), spaceWith([resown]))), []);
});

void test('a stage sent back by an unsowing is what a later sowing is compared against', () => {
  const was = spaceWith([growing]);
  const sent = knownAfter(was, NOTHING_PUBLISHED, editsOwed(was, NOTHING_PUBLISHED));
  const unsown = knownAfter(was, sent, [
    { kind: 'unsown', spaceId: 's1', plantingId: 'p1', stageKey: 'sown', on: TODAY },
  ]);

  assert.ok(kindsOf(editsOwed(was, unsown)).includes('stage'));
});

function spaceWithPurpose(purpose: GardenSpace['purpose']): readonly GardenSpace[] {
  return [{ ...spaceWith([])[0], purpose } as unknown as GardenSpace];
}

void test('a changed goal is sent to the account', () => {
  const edits = owedAfterSending(spaceWithPurpose('food'), spaceWithPurpose('flowers'));
  assert.deepEqual(edits, [{ kind: 'purpose', spaceId: 's1', purpose: 'flowers' }]);
});

void test('a goal given to a space that had none is sent to the account', () => {
  const edits = owedAfterSending(spaceWithPurpose(undefined), spaceWithPurpose('both'));
  assert.deepEqual(edits, [{ kind: 'purpose', spaceId: 's1', purpose: 'both' }]);
});

void test('a goal that has not changed is not sent', () => {
  assert.deepEqual(owedAfterSending(spaceWithPurpose('food'), spaceWithPurpose('food')), []);
});
