import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type Planting } from '@trellis/domain';

import type { WireCandidate, WireSeededSeason } from '../model/wire-season';
import type { AnswerLog, AnswerRecord } from '../model/answer-log';
import { revivedCard } from '../model/answered-cards';
import type { Season } from '../model/season';
import { withStageCorrected } from './corrected';
import { reversalsBetween, reversalsFrom, reversalStands } from '../model/reversals';
import { observationsFrom, withObservations } from './observed';
import { answerBefore, withAfterPinned, withAnswerTakenBack } from './taken-back';
import { wateringsFrom, withWaterings } from './watered';

const TODAY = calendarDay('2027-06-20');

const stage = (stage_key: string, entry_condition: object): object => ({
  stage_key,
  entry_condition,
});

const tomato = {
  slug: 'tomato',
  stages: [
    stage('seedling', { kind: 'elapsed_days', days: 14 }),
    stage('vegetative', { kind: 'elapsed_days', days: 14 }),
    stage('flowering', { kind: 'user_observation', prompt: 'Is it flowering?' }),
    stage('fruiting', { kind: 'elapsed_days', days: 14 }),
  ],
  sowing: { propagation_methods: ['direct_sow'] },
} as unknown as CropRecord;

const planting = {
  id: 'p1',
  container_id: 'c1',
  crop_slug: 'tomato',
  quantity: 1,
  status: 'active',
  current_stage_key: 'vegetative',
  stage_entered_on: '2027-06-01',
  started_on: '2027-05-01',
  jobs_done: [],
  supply_marks: [],
} as unknown as Planting;

const card = (id: string, family: string, templateId: string): WireCandidate =>
  ({
    id,
    garden_space_id: 's1',
    planting_id: 'p1',
    family,
    template_id: templateId,
    slot_values: {},
    window_start: '2027-06-20T00:00:00.000Z',
    window_end: '2027-06-21T00:00:00.000Z',
  }) as unknown as WireCandidate;

const WATERING = card('s1:p1:water', 'water.outdoor', 'water.outdoor');

const FLOWERING = card('s1:p1:flowering', 'observe', 'observe.confirm.flowering');

const wire = {
  spaces: [{ id: 's1', plantings: [planting] }],
  crops: { tomato },
  days: [
    { date: TODAY, released: [WATERING, FLOWERING], held: [], heldByBudget: [], withdrawn: [] },
  ],
} as unknown as WireSeededSeason;

const season = {
  days: [{ date: TODAY, released: [WATERING, FLOWERING].map(revivedCard) }],
} as unknown as Season;

const done = (taskId: string, at: string): AnswerRecord => ({
  answer: 'done',
  taskId,
  effectiveOn: TODAY,
  answeredOn: TODAY,
  occurredAt: `2027-06-20T${at}:00.000Z`,
  source: 'just-now',
});

const notToday = (taskId: string, at: string): AnswerRecord => ({
  answer: 'not-today',
  taskId,
  answeredOn: TODAY,
  occurredAt: `2027-06-20T${at}:00.000Z`,
});

function answered(seeded: WireSeededSeason, log: AnswerLog): WireSeededSeason {
  const observed = withObservations(seeded, observationsFrom(season, log));
  return withWaterings(observed, wateringsFrom(season, log));
}

function plantIn(seeded: WireSeededSeason): Planting {
  const found = seeded.spaces[0]?.plantings[0];
  assert.ok(found);
  return found;
}

function beforeOf(
  seeded: WireSeededSeason,
  taskId: string,
): NonNullable<ReturnType<typeof answerBefore>> {
  const before = answerBefore(seeded, taskId, TODAY);
  assert.ok(before);
  return before;
}

void test('a watering changed from done leaves the plant unwatered, as it was', () => {
  const before = beforeOf(wire, WATERING.id);
  const watered = answered(wire, [done(WATERING.id, '08:00')]);
  assert.equal(plantIn(watered).last_watered_on, TODAY);

  const log = [done(WATERING.id, '08:00'), notToday(WATERING.id, '09:00')];
  const changed = answered(withAnswerTakenBack(watered, before), log);
  assert.equal(plantIn(changed).last_watered_on, undefined);
});

void test('a stage seen and then changed from done puts the plant back in its stage', () => {
  const before = beforeOf(wire, FLOWERING.id);
  const flowering = answered(wire, [done(FLOWERING.id, '08:00')]);
  assert.equal(plantIn(flowering).current_stage_key, 'flowering');

  const log = [done(FLOWERING.id, '08:00'), notToday(FLOWERING.id, '09:00')];
  const changed = plantIn(answered(withAnswerTakenBack(flowering, before), log));
  assert.equal(changed.current_stage_key, 'vegetative');
  assert.equal(changed.stage_entered_on, '2027-06-01');
});

void test('changing one answer keeps a later answer the same plant was given today', () => {
  const seenFirst = beforeOf(wire, FLOWERING.id);
  const both = answered(wire, [done(FLOWERING.id, '08:00'), done(WATERING.id, '08:30')]);

  const log = [
    done(FLOWERING.id, '08:00'),
    done(WATERING.id, '08:30'),
    notToday(FLOWERING.id, '09:00'),
  ];
  const changed = plantIn(answered(withAnswerTakenBack(both, seenFirst), log));
  assert.equal(changed.current_stage_key, 'vegetative');
  assert.equal(changed.last_watered_on, TODAY);
});

void test('a plant counted again after the answer keeps its new count when the answer changes', () => {
  const before = beforeOf(wire, WATERING.id);
  const watered = answered(wire, [done(WATERING.id, '08:00')]);
  const recounted = {
    ...watered,
    spaces: [{ ...watered.spaces[0], plantings: [{ ...plantIn(watered), quantity: 3 }] }],
  } as unknown as WireSeededSeason;

  const changed = plantIn(withAnswerTakenBack(recounted, before));
  assert.equal(changed.quantity, 3);
  assert.equal(changed.last_watered_on, undefined);
});

void test('a stage set back by hand after the answer stays when the answer changes', () => {
  const before = beforeOf(wire, FLOWERING.id);
  const flowering = answered(wire, [done(FLOWERING.id, '08:00')]);
  const pinned = withAfterPinned(before, flowering, ['p1']);
  const corrected = withStageCorrected(
    flowering,
    { spaceId: 's1', plantingId: 'p1', stageKey: 'seedling', on: TODAY },
    new Set(),
  );
  assert.equal(plantIn(corrected).current_stage_key, 'seedling');

  const log = [done(FLOWERING.id, '08:00'), notToday(FLOWERING.id, '10:00')];
  const changed = plantIn(answered(withAnswerTakenBack(corrected, pinned), log));
  assert.equal(changed.current_stage_key, 'seedling');
  assert.equal(changed.stage_entered_on, TODAY);
});

void test('a watering changed after a restart still steps the account back', () => {
  const before = beforeOf(wire, WATERING.id);
  const watered = answered(wire, [done(WATERING.id, '08:00')]);

  const restored = withAnswerTakenBack(watered, before);

  const owed = reversalsBetween(watered.spaces, restored.spaces);
  assert.deepEqual(owed, [{ kind: 'wateredBack', spaceId: 's1', plantingId: 'p1', on: null }]);
  const afterRestart = reversalsFrom(JSON.stringify(owed));
  assert.deepEqual(afterRestart, owed);
  assert.ok(afterRestart.every((reversal) => reversalStands(restored.spaces, reversal)));
});

void test('an unsowing owed by a changed answer lapses once the plant is sown again', () => {
  const planned = {
    ...wire,
    spaces: [{ ...wire.spaces[0], plantings: [{ ...planting, status: 'planned' }] }],
  } as unknown as WireSeededSeason;

  const owed = reversalsBetween(wire.spaces, planned.spaces);
  assert.deepEqual(
    owed.map((reversal) => reversal.kind),
    ['unsown'],
  );
  assert.ok(owed.every((reversal) => reversalStands(planned.spaces, reversal)));
  assert.ok(owed.every((reversal) => !reversalStands(wire.spaces, reversal)));
});

void test('a batch owed to come out lapses once its bed is gone', () => {
  const gone = { kind: 'gone', spaceId: 's1', plantingId: 'p9', on: TODAY } as const;
  assert.ok(reversalStands(wire.spaces, gone));
  assert.ok(!reversalStands([], gone));
});
