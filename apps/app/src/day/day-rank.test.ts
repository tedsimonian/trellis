import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Task } from '@trellis/domain';

import { compareForDay, orderForDay } from '@trellis/task-engine';

const NOON = new Date('2028-04-20T12:00:00.000Z');
const TOMORROW = new Date('2028-04-21T00:00:00.000Z');
const NEXT_WEEK = new Date('2028-04-24T00:00:00.000Z');

function taskOf(
  id: string,
  templateId: string,
  windowEnd: Date,
  weather: boolean,
  plantingId: string | null = null,
): Task {
  return {
    id,
    planting_id: plantingId,
    template_id: templateId,
    window_start: new Date('2028-04-01T00:00:00.000Z'),
    window_end: windowEnd,
    weather_dependent: weather,
    urgency: 'normal',
    status: 'released',
    slot_values: {},
  } as unknown as Task;
}

void test('a sowing whose last day is today comes before a late job and a closing job', () => {
  const sowing = taskOf('sow', 'sow.direct.open_window', TOMORROW, false);
  const late = taskOf(
    'late',
    'water.outdoor.dry_spell',
    new Date('2028-04-19T00:00:00.000Z'),
    false,
  );
  const closing = taskOf('closing', 'water.outdoor.dry_spell', NEXT_WEEK, false);
  const sorted = [closing, late, sowing].sort((a, b) => compareForDay(a, b, NOON));
  assert.deepEqual(
    sorted.map((task) => task.id),
    ['sow', 'late', 'closing'],
  );
});

void test('a weather card still comes before a sowing whose last day is today', () => {
  const sowing = taskOf('sow', 'sow.direct.open_window', TOMORROW, false);
  const frost = taskOf('frost', 'frost.protect.cover', NEXT_WEEK, true);
  const sorted = [sowing, frost].sort((a, b) => compareForDay(a, b, NOON));
  assert.deepEqual(
    sorted.map((task) => task.id),
    ['frost', 'sow'],
  );
});

void test('a sowing with days left keeps its usual place', () => {
  const sowing = taskOf('sow', 'sow.direct.open_window', NEXT_WEEK, false);
  const late = taskOf(
    'late',
    'water.outdoor.dry_spell',
    new Date('2028-04-19T00:00:00.000Z'),
    false,
  );
  const sorted = [sowing, late].sort((a, b) => compareForDay(a, b, NOON));
  assert.deepEqual(
    sorted.map((task) => task.id),
    ['late', 'sow'],
  );
});

void test('the seeds for a sowing come before that sowing', () => {
  const seeds = taskOf('seeds', 'acquire.seed.sowing_open', NEXT_WEEK, false, 'lettuce');
  const sowing = taskOf('sow', 'sow.direct.open_window', NEXT_WEEK, false, 'lettuce');
  const sorted = orderForDay([sowing, seeds], NOON);
  assert.deepEqual(
    sorted.map((task) => task.id),
    ['seeds', 'sow'],
  );
});

void test('seeds for another planting keep their usual place', () => {
  const seeds = taskOf('seeds', 'acquire.seed.sowing_open', NEXT_WEEK, false, 'radish');
  const sowing = taskOf('sow', 'sow.direct.open_window', TOMORROW, false, 'lettuce');
  const sorted = orderForDay([seeds, sowing], NOON);
  assert.deepEqual(
    sorted.map((task) => task.id),
    ['sow', 'seeds'],
  );
});

void test('a card due between a sowing and its seeds stays below both', () => {
  const seeds = taskOf('seeds', 'acquire.seed.sowing_open', NEXT_WEEK, false, 'lettuce');
  const other = taskOf('other', 'sow.direct.open_window', NEXT_WEEK, false, 'radish');
  const sowing = taskOf('sow', 'sow.direct.open_window', TOMORROW, false, 'lettuce');
  for (const input of [
    [seeds, other, sowing],
    [sowing, other, seeds],
    [other, seeds, sowing],
  ]) {
    assert.deepEqual(
      orderForDay(input, NOON).map((task) => task.id),
      ['seeds', 'sow', 'other'],
    );
  }
});

void test("seeds due the same day as another planting's sowing come before it", () => {
  const sowing = taskOf('sow', 'sow.direct.open_window', NEXT_WEEK, false, 'lettuce-one');
  const second = taskOf('second', 'sow.direct.in_a_planter', NEXT_WEEK, false, 'lettuce-two');
  const seeds = taskOf('seeds', 'acquire.seed.sowing_open', NEXT_WEEK, false, 'lettuce-two');
  for (const input of [
    [sowing, second, seeds],
    [second, sowing, seeds],
    [seeds, second, sowing],
  ]) {
    assert.equal(orderForDay(input, NOON)[0]?.id, 'seeds');
  }
});

void test('the potting mix for a planter comes before a sowing due the same day', () => {
  const sowing = taskOf('sow', 'sow.direct.open_window', NEXT_WEEK, false, 'lettuce');
  const planter = taskOf('planter', 'sow.direct.in_a_planter', NEXT_WEEK, false, 'radish');
  const mix = taskOf('mix', 'acquire.growing_medium.sowing_open', NEXT_WEEK, false, 'radish');
  assert.deepEqual(
    orderForDay([sowing, planter, mix], NOON).map((task) => task.id),
    ['mix', 'sow', 'planter'],
  );
});

void test('on the last day of both, the seeds still come before the sowing', () => {
  const seeds = taskOf('seeds', 'acquire.seed.sowing_open.last_day', TOMORROW, false, 'lettuce');
  const sowing = taskOf('sow', 'sow.direct.open_window', TOMORROW, false, 'lettuce');
  const late = taskOf(
    'late',
    'water.outdoor.dry_spell',
    new Date('2028-04-19T00:00:00.000Z'),
    false,
  );
  assert.deepEqual(
    orderForDay([sowing, late, seeds], NOON).map((task) => task.id),
    ['seeds', 'sow', 'late'],
  );
});

void test('a frost card due in two days comes before water due today', () => {
  const water = taskOf('water', 'water.outdoor.dry_spell', TOMORROW, true);
  const frost = taskOf('frost', 'frost.protect.cover', new Date('2028-04-22T00:00:00.000Z'), true);
  const sorted = orderForDay([water, frost], NOON);
  assert.deepEqual(
    sorted.map((task) => task.id),
    ['frost', 'water'],
  );
});
