import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type Planting } from '@trellis/domain';

import type { WireSeededDay, WireSeededSeason } from '../model/wire-season';
import { stagesToPick, withStageCorrected } from './corrected';

const TODAY = calendarDay('2027-06-20');

const stage = (stage_key: string): { stage_key: string; entry_condition: object } => ({
  stage_key,
  entry_condition: { kind: 'elapsed_days', days: 14 },
});

const tomato = {
  slug: 'tomato',
  stages: ['sown', 'germinated', 'seedling', 'vegetative', 'flowering', 'fruiting'].map(stage),
  sowing: { propagation_methods: ['direct_sow'] },
} as unknown as CropRecord;

const planting = {
  id: 'p1',
  crop_slug: 'tomato',
  status: 'active',
  current_stage_key: 'seedling',
  stage_entered_on: '2027-05-20',
  started_on: '2027-05-20',
} as unknown as Planting;

const card = (id: string, weather: boolean, plantingId = 'p1'): WireSeededDay['released'][number] =>
  ({
    id,
    planting_id: plantingId,
    weather_dependent: weather,
    window_start: '2027-06-18T00:00:00.000Z',
    window_end: '2027-06-22T00:00:00.000Z',
  }) as unknown as WireSeededDay['released'][number];

const wire = {
  spaces: [{ id: 's1', plantings: [planting] }],
  crops: { tomato },
  days: [
    {
      date: '2027-06-18',
      released: [
        card('support', false),
        card('frost', true),
        card('answered', false),
        card('other-plant', false, 'p2'),
      ],
      held: [],
      heldByBudget: [],
      withdrawn: [],
    },
  ],
} as unknown as WireSeededSeason;

const correction = { spaceId: 's1', plantingId: 'p1', stageKey: 'seedling', on: TODAY } as const;

void test('a seedling projected into flowering can be set back to seedling', () => {
  assert.equal(
    stagesToPick(tomato, planting, TODAY).includes('seedling'),
    true,
    'the stage it was projected past is offered',
  );
  assert.equal(stagesToPick(tomato, planting, TODAY).includes('flowering'), false);
});

void test('setting flowering back to seedling starts the stage again today', () => {
  const corrected = withStageCorrected(wire, correction, new Set());
  const correctedPlanting = corrected.spaces[0]?.plantings[0];
  assert.ok(correctedPlanting);
  assert.equal(correctedPlanting.current_stage_key, 'seedling');
  assert.equal(correctedPlanting.stage_entered_on, TODAY);
});

void test('going back withdraws open work for later stages but not answered or weather cards', () => {
  const corrected = withStageCorrected(wire, correction, new Set(['answered']));
  const day = corrected.days[0];
  assert.ok(day);
  assert.deepEqual(day.released.map((one) => one.id).sort(), ['answered', 'frost', 'other-plant']);
  assert.deepEqual(
    day.withdrawn.map((one) => one.id),
    ['support'],
  );
});

void test('going forward leaves open work alone', () => {
  const forward = { ...correction, stageKey: 'fruiting' } as const;
  const corrected = withStageCorrected(wire, forward, new Set());
  assert.equal(corrected.days, wire.days);
});

void test('going forward settles the open stage question for that plant only', () => {
  const asked = (id: string, plantingId: string): WireSeededDay['released'][number] => ({
    ...card(id, false, plantingId),
    template_id: 'observe.confirm.flowering',
  });
  const questions = {
    ...wire,
    days: [
      {
        date: '2027-06-18',
        released: [asked('question', 'p1'), asked('other-question', 'p2'), card('support', false)],
        held: [],
        heldByBudget: [],
        withdrawn: [],
      },
    ],
  } as unknown as WireSeededSeason;
  const forward = { ...correction, stageKey: 'fruiting' } as const;
  const corrected = withStageCorrected(questions, forward, new Set());
  const day = corrected.days[0];
  assert.ok(day);
  assert.deepEqual(day.released.map((one) => one.id).sort(), ['other-question', 'support']);
  assert.deepEqual(
    day.withdrawn.map((one) => one.id),
    ['question'],
  );
});

void test('going forward settles a stage question asked on the day of the check-in', () => {
  const askedToday = {
    ...card('question', false),
    template_id: 'observe.confirm.harvest',
    window_start: '2027-06-20T00:00:00.000Z',
    window_end: '2027-06-27T00:00:00.000Z',
  } as unknown as WireSeededDay['released'][number];
  const questions = {
    ...wire,
    days: [{ date: TODAY, released: [askedToday], held: [], heldByBudget: [], withdrawn: [] }],
  } as unknown as WireSeededSeason;
  const forward = { ...correction, stageKey: 'fruiting' } as const;
  const day = withStageCorrected(questions, forward, new Set()).days[0];
  assert.ok(day);
  assert.deepEqual(day.released, []);
  assert.deepEqual(
    day.withdrawn.map((one) => one.id),
    ['question'],
  );
});
