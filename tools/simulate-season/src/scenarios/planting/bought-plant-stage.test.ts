import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type Planting } from '@trellis/domain';

import { plantingAfterAcquiring } from '@trellis/task-engine';

const ON = calendarDay('2027-05-10');

const stage = (stage_key: string, entry_condition: object): object => ({
  stage_key,
  entry_condition,
});

const kale = {
  slug: 'kale',
  stages: [
    stage('sown', { kind: 'task_completed', family: 'sow.indoor' }),
    stage('seedling', { kind: 'elapsed_days', days: 14 }),
    stage('transplant_ready', { kind: 'elapsed_days', days: 28 }),
    stage('vegetative', { kind: 'task_completed', family: 'transplant' }),
  ],
} as unknown as CropRecord;

const planned = (source: Planting['source']): Planting =>
  ({
    id: 'p1',
    crop_slug: 'kale',
    status: 'planned',
    source,
    current_stage_key: 'sown',
    stage_entered_on: '2027-04-01',
    started_on: null,
    supply_marks: [],
  }) as unknown as Planting;

void test('bought plants start at the stage a plant goes out from', () => {
  const started = plantingAfterAcquiring(kale, planned('seedling'), 'plant', ON);
  assert.equal(started.status, 'active');
  assert.equal(started.current_stage_key, 'transplant_ready');
  assert.equal(started.stage_entered_on, ON);
});

void test('bought plants standing in for a sowing start at that stage too', () => {
  const started = plantingAfterAcquiring(kale, planned('seed'), 'plant', ON);
  assert.equal(started.source, 'seedling');
  assert.equal(started.current_stage_key, 'transplant_ready');
});

void test('a crop with no planting-out stage keeps its stage', () => {
  const direct = { slug: 'kale', stages: [stage('sown', { kind: 'elapsed_days', days: 5 })] };
  const started = plantingAfterAcquiring(
    direct as unknown as CropRecord,
    planned('seedling'),
    'plant',
    ON,
  );
  assert.equal(started.current_stage_key, 'sown');
});
