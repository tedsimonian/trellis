import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type Planting } from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import type { AnswerLog } from '../model/answer-log';
import { candidatesById, seasonFromWire, type Season } from '../model/season';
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
    ['cherry-tomato', 'radish', 'basil'],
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

void test('no food is coming once the growing season is over', () => {
  assert.deepEqual(foodOn('2026-12-01'), []);
});

void test('a planned sowing whose window closed unsown brings no food', () => {
  const season = seasonFromWire(SEEDED_SEASON);
  const firstRadishPicked = [...candidatesById(season)].find(
    ([, candidate]) =>
      candidate.planting_id === 'planting-radish-first' &&
      candidate.template_id === 'observe.confirm.harvest',
  );
  assert.ok(firstRadishPicked);
  const log: AnswerLog = [
    {
      answer: 'done',
      taskId: firstRadishPicked[0],
      effectiveOn: TODAY,
      answeredOn: TODAY,
      occurredAt: '2026-08-18T09:00:00Z',
      source: 'just-now',
    },
  ];
  const food = foodOn('2026-09-25', log);
  assert.equal(
    food.find((item) => item.id === 'radish'),
    undefined,
  );
});

void test('a crop with a harvest card open today is ready today', () => {
  const basil = foodOn('2026-08-26').find((item) => item.id === 'basil');
  assert.equal(basil?.on, '2026-08-26');
});

void test('a crop stays ready once a harvest card has opened, though that card closed unanswered', () => {
  const tomato = foodOn('2026-08-25').find((item) => item.id === 'cherry-tomato');
  assert.equal(tomato?.on, '2026-08-25');
});

void test('a crop with a check-ready card open today stays listed after its expected last pick', () => {
  const radish = foodOn('2026-09-21').find((item) => item.id === 'radish');
  assert.equal(radish?.on, '2026-09-21');
});

function seasonWith(change: (planting: Planting) => Planting | null): Season {
  const season = seasonFromWire(SEEDED_SEASON);
  const [first, ...rest] = season.spaces;
  const plantings = first.plantings.flatMap((planting) => change(planting) ?? []);
  return { ...season, spaces: [{ ...first, plantings }, ...rest] };
}

function foodIn(season: Season, day: string): ReturnType<typeof foodComing> {
  return foodComing({ season, log: [], today: calendarDay(day), at: new Date(`${day}T12:00:00Z`) });
}

void test('a sowing still to do counts its maturity from today, not from a window already open', () => {
  const season = seasonWith((planting) =>
    planting.id === 'planting-radish-first' ? null : planting,
  );
  const radish = foodIn(season, '2026-08-25').find((item) => item.id === 'radish');
  assert.equal(radish?.on, '2026-09-19');
});

void test('a plant added already fruiting is not dated a whole season from the day it was added', () => {
  const day = '2026-08-10';
  const season = seasonWith((planting) =>
    planting.id === 'planting-cherry-tomato'
      ? { ...planting, source: 'seedling', started_on: calendarDay(day) }
      : planting,
  );
  const tomato = foodIn(season, day).find((item) => item.id === 'cherry-tomato');
  assert.ok(tomato !== undefined && tomato.on < '2026-09-01');
});
