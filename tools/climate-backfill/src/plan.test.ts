import assert from 'node:assert/strict';
import { test } from 'node:test';

import { daysToFill } from './plan.js';

const DERIVED = { warm_nights_doy: 140, warm_soil_doy: 120 };

void test('a null field is given the derived day', () => {
  assert.deepEqual(daysToFill({ warm_nights_doy: null, warm_soil_doy: null }, DERIVED), [
    { column: 'warm_nights_doy', day: 140 },
    { column: 'warm_soil_doy', day: 120 },
  ]);
});

void test('a stored day is kept, even when the derived day differs', () => {
  assert.deepEqual(daysToFill({ warm_nights_doy: 155, warm_soil_doy: null }, DERIVED), [
    { column: 'warm_soil_doy', day: 120 },
  ]);
});

void test('a field whose derived day is null stays null', () => {
  const none = { warm_nights_doy: null, warm_soil_doy: null };
  assert.deepEqual(daysToFill(none, none), []);
});
