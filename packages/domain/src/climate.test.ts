import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hardinessZoneNumber } from './climate.js';

await test('hardinessZoneNumber reads the leading zone number of a loosely written label', () => {
  assert.equal(hardinessZoneNumber('7'), 7);
  assert.equal(hardinessZoneNumber('7A'), 7);
  assert.equal(hardinessZoneNumber('7a '), 7);
  assert.equal(hardinessZoneNumber('7b'), 7);
  assert.equal(hardinessZoneNumber('10a'), 10);
});

await test('hardinessZoneNumber gives null for a label with no leading number', () => {
  assert.equal(hardinessZoneNumber(''), null);
  assert.equal(hardinessZoneNumber('a7'), null);
  assert.equal(hardinessZoneNumber('zone 7'), null);
});
