import assert from 'node:assert/strict';
import { test } from 'node:test';

import { halfZoneIndex } from './zone.js';

await test('halfZoneIndex indexes each half of a zone', () => {
  assert.equal(halfZoneIndex('1a'), 0);
  assert.equal(halfZoneIndex('1b'), 1);
  assert.equal(halfZoneIndex('7a'), 12);
  assert.equal(halfZoneIndex('13b'), 25);
});

await test('halfZoneIndex refuses a label that is not a number and a lowercase half', () => {
  for (const label of ['7', '7A', '7a ', ' 7a', '7c', 'zone 7a', '']) {
    assert.equal(halfZoneIndex(label), null, label);
  }
});

await test('halfZoneIndex refuses a zone the USDA map does not define', () => {
  assert.equal(halfZoneIndex('0a'), null);
  assert.equal(halfZoneIndex('14a'), null);
});
