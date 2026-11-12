import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type Container, type Planting } from '@trellis/domain';

import type { WireCandidate, WireSeededSeason } from '../model/wire-season';
import { withStockings } from './stocked';
import { answerBefore, withAnswerTakenBack } from './taken-back';

const TODAY = calendarDay('2027-04-10');

const planting = {
  id: 'p1',
  container_id: 'c1',
  crop_slug: 'tomato',
  quantity: 1,
  status: 'planned',
  source: 'seed',
  current_stage_key: 'seedling',
  stage_entered_on: TODAY,
  started_on: null,
  jobs_done: [],
  supply_marks: [],
} as unknown as Planting;

const container = (id: string, filled?: boolean): Container =>
  ({
    id,
    kind: 'container',
    label: id,
    quantity: 1,
    ...(filled === undefined ? {} : { already_filled: filled }),
  }) as unknown as Container;

const pottingMixCard = {
  id: 's1:p1:mix',
  garden_space_id: 's1',
  planting_id: 'p1',
  family: 'acquire',
  rule_id: 'acquire.growing_medium',
  template_id: 'acquire.growing_medium',
  slot_values: {},
} as unknown as WireCandidate;

function wireWith(containers: readonly Container[]): WireSeededSeason {
  return {
    spaces: [{ id: 's1', containers, plantings: [planting] }],
    crops: {},
    days: [{ date: TODAY, released: [pottingMixCard], held: [], heldByBudget: [], withdrawn: [] }],
  } as unknown as WireSeededSeason;
}

const stocking = {
  spaceId: 's1',
  supply: 'growing_medium',
  plantingIds: ['p1'],
  on: TODAY,
} as const;

function filledOf(wire: WireSeededSeason, id: string): boolean | undefined {
  return wire.spaces[0]?.containers.find((one) => one.id === id)?.already_filled;
}

void test('a Done on a potting mix card marks that planter filled and no other', () => {
  const wire = wireWith([container('c1'), container('c2')]);
  const stocked = withStockings(wire, [stocking]);
  assert.equal(filledOf(stocked, 'c1'), true);
  assert.equal(filledOf(stocked, 'c2'), undefined);
});

void test('a Done on any other supply card leaves the planter unanswered', () => {
  const stocked = withStockings(wireWith([container('c1')]), [{ ...stocking, supply: 'seed' }]);
  assert.equal(filledOf(stocked, 'c1'), undefined);
});

void test('taking the Done back returns the planter to what was said before', () => {
  for (const said of [undefined, false] as const) {
    const wire = wireWith([container('c1', said)]);
    const before = answerBefore(wire, pottingMixCard.id, TODAY);
    assert.ok(before);
    const stocked = withStockings(wire, [stocking]);
    assert.equal(filledOf(stocked, 'c1'), true);
    assert.equal(filledOf(withAnswerTakenBack(stocked, before), 'c1'), said);
  }
});

void test('a planter already said filled stays filled when the Done is taken back', () => {
  const wire = wireWith([container('c1', true)]);
  const before = answerBefore(wire, pottingMixCard.id, TODAY);
  assert.ok(before);
  assert.equal(filledOf(withAnswerTakenBack(withStockings(wire, [stocking]), before), 'c1'), true);
});
