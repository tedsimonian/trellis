import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import type { AnswerLog } from '../model/answer-log';
import { candidatesById, seasonFromWire } from '../model/season';
import { foodComing } from './food-coming';

const TODAY = calendarDay('2026-08-18');

function foodOn(day: string, log: AnswerLog = []): ReturnType<typeof foodComing> {
  return foodComing({
    season: seasonFromWire(SEEDED_SEASON),
    log,
    today: calendarDay(day),
    at: new Date(`${day}T12:00:00Z`),
  });
}

void test('a radish sown on the planting start date is ready after its shortest maturity', () => {
  const food = foodOn(TODAY);
  const radish = food.find((item) => item.id === 'radish');
  assert.equal(radish?.on, '2026-08-29');
});

void test('food is listed once per crop, soonest first', () => {
  const food = foodOn(TODAY);
  assert.deepEqual(
    food.map((item) => item.id),
    ['cherry-tomato', 'basil', 'radish'],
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
  const food = foodOn(TODAY, log);
  assert.equal(
    food.find((item) => item.id === 'cherry-tomato'),
    undefined,
  );
});

void test('a crop leaves the list once its harvest window has passed', () => {
  const food = foodOn('2026-12-31');
  assert.equal(
    food.find((item) => item.id === 'radish'),
    undefined,
  );
});

void test('a planned sowing whose window closed unsown brings no food', () => {
  const food = foodOn('2026-09-21');
  assert.equal(
    food.find((item) => item.id === 'radish'),
    undefined,
  );
});

void test('a crop with a harvest card open today is ready today', () => {
  const basil = foodOn('2026-08-25').find((item) => item.id === 'basil');
  assert.equal(basil?.on, '2026-08-25');
});

void test('a crop stays ready once a harvest card has opened, though that card closed unanswered', () => {
  const tomato = foodOn('2026-08-25').find((item) => item.id === 'cherry-tomato');
  assert.equal(tomato?.on, '2026-08-25');
});

void test('a crop with a check-ready card open today stays listed after its expected last pick', () => {
  const radish = foodOn('2026-09-20').find((item) => item.id === 'radish');
  assert.equal(radish?.on, '2026-09-20');
});
