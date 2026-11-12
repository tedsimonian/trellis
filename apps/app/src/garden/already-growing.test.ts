import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Planting } from '@trellis/domain';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { addAgainOf } from './already-growing';

const TOMATO = CROP_CATALOGUE['cherry-tomato'];

function endedAt(stageKey: string): Planting {
  return { current_stage_key: stageKey } as unknown as Planting;
}

void test('a plant that ended while fruiting is added again as fruiting', () => {
  assert.ok(TOMATO !== undefined);
  assert.equal(addAgainOf(TOMATO, endedAt('fruiting')).along, 'fruiting');
});

void test('a plant that ended before any named stage is added again as small', () => {
  assert.ok(TOMATO !== undefined);
  assert.equal(addAgainOf(TOMATO, endedAt('sown')).along, 'small');
});
