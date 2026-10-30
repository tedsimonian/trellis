import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import { seasonFromWire } from '../model/season';
import { foodComing } from './food-coming';

const TODAY = calendarDay('2026-08-18');

void test('a radish sown on the planting start date is ready after its shortest maturity', () => {
  const food = foodComing(seasonFromWire(SEEDED_SEASON), [], TODAY);
  const radish = food.find((item) => item.id === 'radish');
  assert.equal(radish?.on, '2026-08-29');
});

void test('food is listed once per crop, soonest first', () => {
  const food = foodComing(seasonFromWire(SEEDED_SEASON), [], TODAY);
  assert.deepEqual(
    food.map((item) => item.id),
    ['basil', 'cherry-tomato', 'radish'],
  );
});
