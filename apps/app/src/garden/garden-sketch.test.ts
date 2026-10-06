import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ClimateCell, Location } from '@trellis/domain';

import { NO_ANSWERS, type ContainerPlan, type OnboardingAnswers } from '../model/answers';
import { MOST_TILES, sketchOf } from './garden-sketch';

const PLACE = {
  location: { label: 'Denver, CO' } as unknown as Location,
  climate: { hardiness_zone: '7a' } as unknown as ClimateCell,
};

function plan(key: string, kind: 'plot' | 'container', slugs: string[], count = 1): ContainerPlan {
  return {
    key,
    slugs,
    kind,
    type: null,
    material: null,
    depthBandId: null,
    lengthBandId: null,
    widthBandId: null,
    alreadyFilled: null,
    count,
    name: null,
  };
}

function answered(patch: Partial<OnboardingAnswers>): OnboardingAnswers {
  return { ...NO_ANSWERS, ...patch };
}

void test('an empty setup draws nothing and says so', () => {
  const sketch = sketchOf(NO_ANSWERS, []);
  assert.equal(sketch.summary, 'Your garden so far: nothing yet');
  assert.equal(sketch.frame, null);
  assert.deepEqual(sketch.tiles, []);
});

void test('the place and the kind of space frame the sketch', () => {
  const sketch = sketchOf(answered({ place: PLACE, exposure: 'greenhouse' }), []);
  assert.equal(sketch.town, 'Denver, CO');
  assert.equal(sketch.zone, '7a');
  assert.equal(sketch.frame, 'greenhouse');
  assert.equal(sketch.summary, 'Your garden so far: Denver, CO, greenhouse');
});

void test('containers and plants are counted in the summary', () => {
  const sketch = sketchOf(answered({ exposure: 'outdoor', picks: ['tomato', 'basil', 'kale'] }), [
    plan('a', 'plot', ['kale']),
    plan('b', 'container', ['tomato', 'basil'], 2),
  ]);
  assert.equal(sketch.summary, 'Your garden so far: outdoors, 1 bed, 2 planters, 3 plants');
  assert.deepEqual(
    sketch.tiles.map((tile) => [tile.kind, tile.count, tile.plants]),
    [
      ['plot', 1, ['kale']],
      ['container', 2, ['tomato', 'basil']],
    ],
  );
});

void test('a single bed and a single plant use the singular', () => {
  const sketch = sketchOf(answered({ exposure: 'outdoor', picks: ['kale'] }), [
    plan('a', 'plot', ['kale']),
  ]);
  assert.equal(sketch.summary, 'Your garden so far: outdoors, 1 bed, 1 plant');
});

void test('picks without a container yet stay loose', () => {
  const sketch = sketchOf(answered({ picks: ['kale', 'basil'] }), []);
  assert.deepEqual(sketch.loosePlants, ['kale', 'basil']);
});

void test('tiles past the limit are counted, not drawn', () => {
  const plans = Array.from({ length: MOST_TILES + 2 }, (_, at) =>
    plan(String(at), 'container', []),
  );
  const sketch = sketchOf(answered({ exposure: 'indoor' }), plans);
  assert.equal(sketch.tiles.length, MOST_TILES);
  assert.equal(sketch.hiddenTiles, 2);
});
