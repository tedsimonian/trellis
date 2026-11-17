import assert from 'node:assert/strict';
import { test } from 'node:test';

import { daysToFill } from './backfill-steps.js';

const UNKNOWN = { warm_nights_doy: null, warm_soil_doy: null, warm_soil_never: null };
const DERIVED = { warm_nights_doy: 140, warm_soil_doy: 120, warm_soil_never: false };

void test('a null field is given the derived day', () => {
  assert.deepEqual(daysToFill(UNKNOWN, DERIVED), [
    { kind: 'warm_nights', day: 140 },
    { kind: 'warm_soil', day: 120, never: false },
  ]);
});

void test('a stored day is kept, even when the derived day differs', () => {
  assert.deepEqual(daysToFill({ ...UNKNOWN, warm_nights_doy: 155 }, DERIVED), [
    { kind: 'warm_soil', day: 120, never: false },
  ]);
});

void test('soil that never warms is stored as never, with no day', () => {
  const never = { ...DERIVED, warm_soil_doy: null, warm_soil_never: true };
  assert.deepEqual(daysToFill({ ...UNKNOWN, warm_nights_doy: 155 }, never), [
    { kind: 'warm_soil', day: null, never: true },
  ]);
});

void test('warm soil already marked never is kept, even when a new derivation finds a day', () => {
  const stored = { warm_nights_doy: 155, warm_soil_doy: null, warm_soil_never: true };
  assert.deepEqual(daysToFill(stored, DERIVED), []);
});

void test('a field whose derivation is unknown stays null', () => {
  assert.deepEqual(daysToFill(UNKNOWN, UNKNOWN), []);
});
