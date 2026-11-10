import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Task } from '@trellis/domain';
import { orderForDay } from '@trellis/task-engine';

import { listDay } from './listing';

const NOON = new Date('2028-04-20T12:00:00.000Z');
const TOMORROW = new Date('2028-04-21T00:00:00.000Z');
const IN_TWO_DAYS = new Date('2028-04-22T00:00:00.000Z');

function taskOf(id: string, templateId: string, windowEnd: Date): Task {
  return {
    id,
    planting_id: null,
    garden_space_id: 'bed',
    template_id: templateId,
    headline: id,
    window_start: new Date('2028-04-01T00:00:00.000Z'),
    window_end: windowEnd,
    weather_dependent: true,
    urgency: 'normal',
    status: 'released',
    slot_values: {},
  } as unknown as Task;
}

void test('a frost card is listed even with four routine weather tasks', () => {
  const water = ['a', 'b', 'c', 'd'].map((id) => taskOf(id, 'water.outdoor.dry_spell', TOMORROW));
  const frost = taskOf('frost', 'frost.protect.cover', IN_TWO_DAYS);
  const listing = listDay(orderForDay([...water, frost], NOON), null, {});
  assert.ok(listing.listed.some((entry) => entry.id === 'frost'));
  assert.equal(listing.listed[0]?.id, 'frost');
});
