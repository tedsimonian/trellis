import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FROST_LIKELIHOOD_THRESHOLDS, type FrostProbabilityResolution } from '@trellis/domain';

import { frostBandFor, multiModelProvider } from './frost.js';

const RESOLUTIONS: readonly FrostProbabilityResolution[] = ['ensemble', 'multi_model'];

const JUST_BELOW = 0.001;

for (const resolution of RESOLUTIONS) {
  const thresholds = FROST_LIKELIHOOD_THRESHOLDS[resolution];

  void test(`${resolution}: each threshold belongs to the band it opens`, () => {
    assert.equal(frostBandFor(thresholds.watch, resolution), 'watch');
    assert.equal(frostBandFor(thresholds.elevated, resolution), 'elevated');
    assert.equal(frostBandFor(thresholds.high, resolution), 'high');
  });

  void test(`${resolution}: just under each threshold stays in the band below`, () => {
    assert.equal(frostBandFor(thresholds.watch - JUST_BELOW, resolution), 'none');
    assert.equal(frostBandFor(thresholds.elevated - JUST_BELOW, resolution), 'watch');
    assert.equal(frostBandFor(thresholds.high - JUST_BELOW, resolution), 'elevated');
  });

  void test(`${resolution}: no chance of frost is none and certain frost is high`, () => {
    assert.equal(frostBandFor(0, resolution), 'none');
    assert.equal(frostBandFor(1, resolution), 'high');
  });
}

void test('four national models can only reach none, elevated and high', () => {
  const FROST_MEMBERS = [0, 1, 2, 3, 4];
  const bands = FROST_MEMBERS.map((frosty) => {
    const minima = [...Array<number>(frosty).fill(-3), ...Array<number>(4 - frosty).fill(5)];
    return multiModelProvider.compute(minima)?.band;
  });
  assert.deepEqual(bands, ['none', 'elevated', 'elevated', 'high', 'high']);
});

void test('a member exactly at freezing counts as frosty', () => {
  assert.equal(multiModelProvider.compute([0, 5])?.probability, 0.5);
});

void test('the multi-model provider reports the member count and its resolution', () => {
  const frost = multiModelProvider.compute([-2, 3, 4, 5]);
  assert.ok(frost);
  assert.equal(frost.memberCount, 4);
  assert.equal(frost.resolution, 'multi_model');
  assert.equal(frost.probability, 0.25);
  assert.equal(frost.band, 'elevated');
});

void test('no members gives no forecast rather than a zero', () => {
  assert.equal(multiModelProvider.compute([]), null);
});
