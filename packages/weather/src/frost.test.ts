import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FROST_BAND_THRESHOLDS, type FrostProbabilityResolution } from '@trellis/domain';

import { ensembleProvider, frostBandFor, multiModelProvider } from './frost.js';

const RESOLUTIONS: readonly FrostProbabilityResolution[] = ['ensemble', 'multi_model'];

const JUST_BELOW = 0.001;

for (const resolution of RESOLUTIONS) {
  const thresholds = FROST_BAND_THRESHOLDS[resolution];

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
  assert.equal(ensembleProvider.compute([0, 5])?.probability, 0.5);
});

void test('the ensemble provider reports the member count and its resolution', () => {
  const frost = ensembleProvider.compute([-2, -1, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(frost);
  assert.equal(frost.memberCount, 10);
  assert.equal(frost.resolution, 'ensemble');
  assert.equal(frost.probability, 0.2);
  assert.equal(frost.band, 'watch');
});

void test('no members gives no forecast rather than a zero', () => {
  assert.equal(ensembleProvider.compute([]), null);
  assert.equal(multiModelProvider.compute([]), null);
});
