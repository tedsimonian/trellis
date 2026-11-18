import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type GardenSpace, type Planting } from '@trellis/domain';

import { endedUnseenLines } from './ended-unseen-lines';

function endedPlanting(fields: Record<string, unknown>): Planting {
  return {
    id: 'p1',
    container_id: 'c1',
    crop_slug: 'tomato',
    quantity: 1,
    status: 'failed',
    current_stage_key: 'fruiting',
    stage_entered_on: calendarDay('2027-06-20'),
    started_on: calendarDay('2027-05-25'),
    ending_awaits_answer: true,
    jobs_done: [],
    supply_marks: [],
    ...fields,
  } as unknown as Planting;
}

function linesOf(fields: Record<string, unknown>): readonly string[] {
  const space = {
    id: 's1',
    name: 'Balcony',
    containers: [{ id: 'c1', kind: 'container', label: 'Pot', quantity: 1 }],
    plantings: [endedPlanting(fields)],
  } as unknown as GardenSpace;
  const [planting] = space.plantings;
  assert.ok(planting);
  return endedUnseenLines(space, planting);
}

void test('a frost the weather showed is called a frost', () => {
  const lines = linesOf({ ended_on: '2027-10-12', ended_on_seen: true });
  assert.ok(lines.includes('Frost on October\u00A012.'));
});

void test('a night the usual date stood in for is never called a frost', () => {
  const lines = linesOf({ ended_on: '2027-10-12' });
  assert.ok(lines.includes('Likely ended around the usual frost date, October\u00A012.'));
  assert.ok(!lines.some((line) => line.startsWith('Frost on')));
});

void test('an ending after the last clear night keeps its own line', () => {
  const lines = linesOf({ ended_on: '2027-10-12', last_clear_night: '2027-10-03' });
  assert.ok(lines.includes('Ended some time after October\u00A03.'));
});
