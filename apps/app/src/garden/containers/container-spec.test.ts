import assert from 'node:assert/strict';
import { test } from 'node:test';

import { defaultUnitPreferences } from '@trellis/domain';

import { setupDepthCm } from './container-spec';

const US = defaultUnitPreferences('US');
const CM_PER_INCH = 2.54;

function inchesFor(floorInches: number): number {
  return Math.round(setupDepthCm(floorInches * CM_PER_INCH, US) / CM_PER_INCH);
}

void test('a depth a crop needs is raised to the nearest depth the setup question offers', () => {
  assert.deepEqual([4, 6, 8, 12].map(inchesFor), [6, 6, 10, 18]);
});

void test('a depth beyond the deepest band stays at the deepest figure', () => {
  assert.equal(inchesFor(40), 24);
});
