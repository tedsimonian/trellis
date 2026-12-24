import assert from 'node:assert/strict';
import { test } from 'node:test';

import { flagIsOn, flagStateFrom, flagVariant } from './reading.js';

await test('a missing reading leaves every flag off', () => {
  assert.equal(flagIsOn(null, 'new-journal'), false);
  assert.equal(flagVariant(null, 'journal-copy'), null);
});

await test('a variant string is on and names the arm', () => {
  const state = flagStateFrom('test');
  assert.equal(state.on, true);
  assert.equal(state.variant, 'test');
});

await test('an absent PostHog value stays off', () => {
  assert.deepEqual(flagStateFrom(undefined), { on: false, variant: null });
  assert.deepEqual(flagStateFrom(false), { on: false, variant: null });
});
