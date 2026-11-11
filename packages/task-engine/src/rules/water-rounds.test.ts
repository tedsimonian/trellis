import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bedRoundCropFields } from './water-rounds.js';
import type { DueWatering } from './builder.js';

function leadWith(figureFields: readonly string[]): DueWatering {
  return { facts: { figureFields } } as unknown as DueWatering;
}

await test('a mixed bed card cites only the lead crop figure fields', () => {
  const lead = leadWith([]);
  assert.deepEqual(bedRoundCropFields(lead, null), []);
});

await test('a mixed bed card keeps the lead figure fields and the consistency fault', () => {
  const lead = leadWith(['water.water_mm_per_week']);
  assert.deepEqual(bedRoundCropFields(lead, 'blossom drop'), [
    'water.water_mm_per_week',
    'water.consistency_faults',
  ]);
});
