import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Planting } from '@trellis/domain';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { addAgainOf } from './already-growing';

const TOMATO = CROP_CATALOGUE['cherry-tomato'];

function endedAt(stageKey: string): Planting {
  return { current_stage_key: stageKey } as unknown as Planting;
}

const DAYS_TO_FLOWER = 30;
const DAYS_TO_FRUIT = 20;
const TIMED_ENTRY: Readonly<Record<string, number>> = {
  flowering: DAYS_TO_FLOWER,
  fruiting: DAYS_TO_FRUIT,
};

function withTimedFruiting(crop: CropRecord): CropRecord {
  return {
    ...crop,
    stages: crop.stages.map((stage) => {
      const days = TIMED_ENTRY[stage.stage_key];
      return days === undefined
        ? stage
        : { ...stage, entry_condition: { kind: 'elapsed_days', days } };
    }),
  } as CropRecord;
}

function pulledOutAfterGrowing(stageKey: string, enteredOn: string, endedOn: string): Planting {
  return {
    source: 'seedling',
    status: 'removed',
    current_stage_key: stageKey,
    stage_entered_on: enteredOn,
    started_on: enteredOn,
    raised_under_cover: true,
    ended_said_on: endedOn,
  } as unknown as Planting;
}

void test('a plant that ended while fruiting is added again as fruiting', () => {
  assert.ok(TOMATO !== undefined);
  assert.equal(addAgainOf(TOMATO, endedAt('fruiting')).along, 'fruiting');
});

void test('a plant that ended before any named stage is added again as small', () => {
  assert.ok(TOMATO !== undefined);
  assert.equal(addAgainOf(TOMATO, endedAt('sown')).along, 'small');
});

void test('a plant whose timed stages passed before it ended is added again at the stage it reached', () => {
  assert.ok(TOMATO !== undefined);
  const planting = pulledOutAfterGrowing('vegetative', '2026-05-01', '2026-07-15');
  assert.equal(addAgainOf(withTimedFruiting(TOMATO), planting).along, 'fruiting');
});

void test('a plant ended before its timed stages came is added again at its stored stage', () => {
  assert.ok(TOMATO !== undefined);
  const planting = pulledOutAfterGrowing('vegetative', '2026-05-01', '2026-05-15');
  assert.equal(addAgainOf(withTimedFruiting(TOMATO), planting).along, 'small');
});
