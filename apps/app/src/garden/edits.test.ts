import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type GardenSpace, type Planting } from '@trellis/domain';

import { editsOwed, knownAfter, NOTHING_PUBLISHED, type GardenEdit } from './edits';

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

const batch = { ...growing, id: 'p2' };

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

const NONE_TAKEN_BACK: ReadonlySet<string> = new Set();

function owedAfterSending(
  was: readonly GardenSpace[],
  now: readonly GardenSpace[],
  takenBack: ReadonlySet<string>,
): readonly GardenEdit[] {
  const sent = editsOwed(was, NOTHING_PUBLISHED, NONE_TAKEN_BACK);
  const known = knownAfter(was, NOTHING_PUBLISHED, sent);
  return editsOwed(now, knownAfter(now, known, []), takenBack);
}

function kindsOf(edits: readonly GardenEdit[]): readonly string[] {
  return edits.map((edit) => edit.kind).sort();
}

void test('a Done taken back sends the plant back to the account', () => {
  const putBack = {
    ...growing,
    status: 'planned',
    started_on: undefined,
    last_watered_on: undefined,
    jobs_done: [],
  } as unknown as Planting;

  const owed = owedAfterSending(spaceWith([growing, batch]), spaceWith([putBack]), new Set(['p1']));
  assert.deepEqual(kindsOf(owed), ['gone', 'jobUndone', 'unsown', 'wateredBack']);
  assert.deepEqual(
    owed.find((edit) => edit.kind === 'wateredBack'),
    { kind: 'wateredBack', spaceId: 's1', plantingId: 'p1', on: null },
  );
  assert.deepEqual(
    owed.find((edit) => edit.kind === 'gone'),
    { kind: 'gone', spaceId: 's1', plantingId: 'p2', on: TODAY },
  );
});

void test('nothing is taken back from a garden that only moved forward', () => {
  const watered = { ...growing, last_watered_on: calendarDay('2027-06-21') } as Planting;
  const owed = owedAfterSending(spaceWith([growing]), spaceWith([watered]), NONE_TAKEN_BACK);
  assert.deepEqual(kindsOf(owed), ['watered']);
});

void test('a resowing does not put the plant back to planned on the account', () => {
  const resown = {
    ...growing,
    status: 'planned',
    started_on: undefined,
    current_stage_key: 'sown',
  } as unknown as Planting;
  const owed = owedAfterSending(spaceWith([growing]), spaceWith([resown]), NONE_TAKEN_BACK);
  assert.ok(!kindsOf(owed).includes('unsown'));
});

void test('a stage sent back by an unsowing is what a later sowing is compared against', () => {
  const putBack = {
    ...growing,
    status: 'planned',
    started_on: undefined,
    current_stage_key: 'sown',
    stage_entered_on: calendarDay('2027-06-01'),
  } as unknown as Planting;
  const was = spaceWith([growing]);
  const back = spaceWith([putBack]);
  const takenBack = new Set(['p1']);
  const sent = knownAfter(was, NOTHING_PUBLISHED, editsOwed(was, NOTHING_PUBLISHED, takenBack));
  const unsown = knownAfter(back, sent, editsOwed(back, sent, takenBack));

  const owed = editsOwed(was, knownAfter(was, unsown, []), NONE_TAKEN_BACK);
  assert.ok(kindsOf(owed).includes('stage'));
});
