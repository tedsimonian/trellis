import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type GardenSpace, type Planting } from '@trellis/domain';
import { acquireRuleId, plantingsCoveredBy } from '@trellis/task-engine';

const planting = (id: string, enteredOn: string): Planting =>
  ({
    id,
    container_id: 'c1',
    crop_slug: 'tomato',
    quantity: 1,
    status: 'planned',
    source: 'seedling',
    current_stage_key: 'seedling',
    stage_entered_on: enteredOn,
    started_on: null,
    jobs_done: [],
    supply_marks: [],
  }) as unknown as Planting;

const space = {
  id: 's1',
  plantings: [planting('last-year', '2026-11-01'), planting('this-year', '2027-02-10')],
} as unknown as GardenSpace;

const card = { planting_id: 'last-year', slot_values: {}, rule_id: acquireRuleId('plant') };

void test('a Buy answer covers only the plantings planned when it was answered', () => {
  const covered = plantingsCoveredBy(space, new Map(), card, 'plant', calendarDay('2026-11-20'));
  assert.deepEqual(
    covered.map((one) => one.id),
    ['last-year'],
  );
});

void test('a Buy card not yet answered covers every matching planting', () => {
  const covered = plantingsCoveredBy(space, new Map(), card, 'plant', null);
  assert.equal(covered.length, 2);
});
