import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Planting } from '@trellis/domain';

import { isReadyToPick, stageBarFor } from './stage-bar';
import { shapeOf } from './stage-shape';

const planting = (status: Planting['status'], stage: Planting['current_stage_key']): Planting =>
  ({ status, current_stage_key: stage, source: 'seed' }) as unknown as Planting;

const bought = (status: Planting['status'], stage: Planting['current_stage_key']): Planting =>
  ({
    status,
    current_stage_key: stage,
    source: 'seedling',
    supply_marks: [{ supply: 'plant', mark: 'have_it' }],
  }) as unknown as Planting;

const alreadyGrowing = (stage: Planting['current_stage_key']): Planting =>
  ({
    status: 'active',
    current_stage_key: stage,
    source: 'seedling',
    supply_marks: [],
  }) as unknown as Planting;

const REACHED: readonly (readonly [Planting['current_stage_key'], number])[] = [
  ['sown', 1],
  ['germinated', 2],
  ['vegetative', 3],
  ['flowering', 3],
  ['fruiting', 3],
  ['harvest', 4],
];

void test('the bar fills one step for each stage the plant has reached', () => {
  const seen = REACHED.map(([stage]) => stageBarFor(planting('active', stage))?.reached);
  assert.deepEqual(
    seen,
    REACHED.map(([, reached]) => reached),
  );
});

void test('a plant still setting fruit is not ready to pick', () => {
  const fruiting = stageBarFor(planting('active', 'fruiting'));
  assert.ok(fruiting !== null && !isReadyToPick(fruiting));
  const boughtFruiting = stageBarFor(bought('active', 'fruiting'));
  assert.ok(boughtFruiting !== null && !isReadyToPick(boughtFruiting));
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

void test('a bought seedling has four steps and starts at Planted', () => {
  const bar = stageBarFor(bought('active', 'seedling'));
  assert.deepEqual(bar?.steps, ['Planted', 'Growing', 'Ready', 'Picked']);
  assert.equal(bar.reached, 1);
  assert.equal(stageBarFor(bought('active', 'vegetative'))?.reached, 2);
  const ready = stageBarFor(bought('active', 'harvest'));
  assert.ok(ready !== null && ready.reached === 3 && isReadyToPick(ready));
  assert.equal(stageBarFor(bought('harvested', 'harvest'))?.reached, 4);
  assert.equal(stageBarFor(planting('active', 'seedling'))?.steps[0], 'Sown');
});

void test('a plant that was already growing starts at its stage name', () => {
  const bar = stageBarFor(alreadyGrowing('seedling'));
  assert.deepEqual(bar?.steps, ['Seedling', 'Growing', 'Ready', 'Picked']);
  assert.equal(bar?.reached, 1);
});

void test('each step has one of the five shapes, and a bought seedling skips the seed', () => {
  assert.deepEqual(stageBarFor(planting('active', 'sown'))?.shapes, [
    'seed',
    'sprout',
    'leafy',
    'fruit',
    'picked',
  ]);
  assert.deepEqual(stageBarFor(bought('active', 'sown'))?.shapes, [
    'sprout',
    'leafy',
    'fruit',
    'picked',
  ]);
});

void test('the lit step shows the same shape the strip draws, and a fruiting plant is still leafy', () => {
  const stages: readonly Planting['current_stage_key'][] = [
    'sown',
    'germinated',
    'seedling',
    'establishment',
    'vegetative',
    'flowering',
    'fruiting',
    'bud_break',
    'harvest',
  ];
  for (const make of [planting, bought]) {
    for (const stage of stages) {
      const plant = make('active', stage);
      const bar = stageBarFor(plant);
      assert.equal(bar?.shapes[bar.reached - 1], shapeOf(plant), stage);
    }
  }
  assert.equal(shapeOf(planting('active', 'fruiting')), 'leafy');
  assert.equal(shapeOf(bought('active', 'fruiting')), 'leafy');
  assert.equal(shapeOf(planting('active', 'harvest')), 'fruit');
});

void test('a bought plant is never drawn as a seed', () => {
  assert.equal(shapeOf(bought('active', 'sown')), 'sprout');
  assert.equal(shapeOf(bought('planned', 'sown')), 'sprout');
  assert.ok(!(stageBarFor(bought('active', 'sown'))?.shapes ?? []).includes('seed'));
});
