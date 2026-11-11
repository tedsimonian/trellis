import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Task } from '@trellis/domain';

import { windowBar } from './window';

function taskBetween(start: string, end: string): Task {
  return {
    template_id: 'sow.direct.open_window',
    window_start: new Date(`${start}T00:00:00.000Z`),
    window_end: new Date(`${end}T00:00:00.000Z`),
    weather_dependent: false,
    slot_values: {},
    weather_tag: null,
  } as unknown as Task;
}

void test('a window that opened earlier names its first day and its last day', () => {
  const bar = windowBar(taskBetween('2027-04-10', '2027-05-01'), new Date('2027-04-17T12:00:00Z'));
  assert.ok(bar);
  assert.equal(bar.start, 'From Apr\u00A010');
  assert.equal(bar.end, 'Last day Apr\u00A030');
});

void test('a window that opens today says Today', () => {
  const bar = windowBar(taskBetween('2027-04-17', '2027-05-01'), new Date('2027-04-17T12:00:00Z'));
  assert.ok(bar);
  assert.equal(bar.start, 'Today');
});
