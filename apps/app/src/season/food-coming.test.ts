import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import type { AnswerLog } from '../model/answer-log';
import { candidatesById, seasonFromWire } from '../model/season';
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

void test('a crop leaves the list once its first pick is confirmed', () => {
  const season = seasonFromWire(SEEDED_SEASON);
  const confirm = [...candidatesById(season)].find(
    ([, candidate]) =>
      candidate.planting_id === 'planting-cherry-tomato' &&
      candidate.template_id === 'observe.confirm.harvest',
  );
  assert.ok(confirm);
  const log: AnswerLog = [
    {
      answer: 'done',
      taskId: confirm[0],
      effectiveOn: TODAY,
      answeredOn: TODAY,
      occurredAt: '2026-08-18T09:00:00Z',
      source: 'just-now',
    },
  ];
  const food = foodComing(season, log, TODAY);
  assert.equal(
    food.find((item) => item.id === 'cherry-tomato'),
    undefined,
  );
});

void test('a crop leaves the list once its harvest window has passed', () => {
  const food = foodComing(seasonFromWire(SEEDED_SEASON), [], calendarDay('2026-12-31'));
  assert.equal(
    food.find((item) => item.id === 'radish'),
    undefined,
  );
});

void test('a planned sowing whose window closed unsown brings no food', () => {
  const food = foodComing(seasonFromWire(SEEDED_SEASON), [], calendarDay('2026-09-20'));
  assert.equal(
    food.find((item) => item.id === 'radish'),
    undefined,
  );
});
