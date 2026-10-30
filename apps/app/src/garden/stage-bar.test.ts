import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Planting } from '@trellis/domain';

import { isReadyToPick, stageBarFor } from './stage-bar';

const planting = (status: Planting['status'], stage: Planting['current_stage_key']): Planting =>
  ({ status, current_stage_key: stage, source: 'seed' }) as unknown as Planting;

const bought = (stage: Planting['current_stage_key']): Planting =>
  ({ status: 'active', current_stage_key: stage, source: 'seedling' }) as unknown as Planting;

const REACHED: readonly (readonly [Planting['current_stage_key'], number])[] = [
  ['sown', 1],
  ['germinated', 2],
  ['vegetative', 3],
  ['flowering', 3],
  ['harvest', 4],
];

void test('the bar fills one step for each stage the plant has reached', () => {
  const seen = REACHED.map(([stage]) => stageBarFor(planting('active', stage))?.reached);
  assert.deepEqual(
    seen,
    REACHED.map(([, reached]) => reached),
  );
});

void test('only a picked planting reaches the last step', () => {
  assert.equal(stageBarFor(planting('harvested', 'harvest'))?.reached, 5);
  const ready = stageBarFor(planting('active', 'harvest'));
  assert.ok(ready !== null && isReadyToPick(ready));
});

void test('a planned, failed or removed planting has no bar', () => {
  assert.equal(stageBarFor(planting('planned', 'sown')), null);
  assert.equal(stageBarFor(planting('failed', 'seedling')), null);
  assert.equal(stageBarFor(planting('removed', 'vegetative')), null);
});

void test('a bought seedling starts at Planted, not Sown', () => {
  assert.equal(stageBarFor(bought('seedling'))?.steps[0], 'Planted');
  assert.equal(stageBarFor(planting('active', 'seedling'))?.steps[0], 'Sown');
});
