import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QUICK_PLAN } from './plans.js';
import { walk } from './walk.js';

void test('a gardener keeps the frost card they need through every forecast and answer', () => {
  const { found } = walk(QUICK_PLAN);
  const surprises = [...found.values()].filter(
    ({ breach }) => !QUICK_PLAN.knownGaps.includes(breach),
  );
  assert.deepEqual(surprises, []);
});
