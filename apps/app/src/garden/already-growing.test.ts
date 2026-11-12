import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type Planting } from '@trellis/domain';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { addAgainOf, alreadyGrowingFields, keptUnderCover } from './already-growing';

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
  };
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

function sownIndoorsThenPulled(stageKey: string): Planting {
  return {
    crop_slug: 'cherry-tomato',
    source: 'seed',
    status: 'removed',
    current_stage_key: stageKey,
    stage_entered_on: '2026-04-01',
    started_on: '2026-03-01',
    raised_under_cover: true,
    ended_said_on: '2026-04-10',
  } as unknown as Planting;
}

function readdedAsGrowing(): Planting {
  return {
    crop_slug: 'cherry-tomato',
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    raised_under_cover: false,
    hardening_off_days_done: 0,
  } as unknown as Planting;
}

void test('an indoor seedling pulled before planting out is added again still under cover', () => {
  assert.ok(TOMATO !== undefined);
  const again = addAgainOf(TOMATO, sownIndoorsThenPulled('seedling'));
  const [readded] = keptUnderCover([readdedAsGrowing()], again);
  assert.equal(readded?.raised_under_cover, true);
});

void test('a plant pulled after it was planted out is added again with no hardening', () => {
  assert.ok(TOMATO !== undefined);
  const again = addAgainOf(TOMATO, sownIndoorsThenPulled('vegetative'));
  const [readded] = keptUnderCover([readdedAsGrowing()], again);
  assert.equal(readded?.raised_under_cover, false);
});

void test('a small plant added already growing outside is past the stage that waits to be planted out', () => {
  assert.ok(TOMATO !== undefined);
  const fields = alreadyGrowingFields({
    crop: TOMATO,
    along: 'small',
    kind: 'plot',
    today: calendarDay('2027-06-01'),
  });
  assert.equal(fields.current_stage_key, 'vegetative');
});

void test('an indoor seedling pulled before planting out is added again at the stage it was at', () => {
  assert.ok(TOMATO !== undefined);
  const again = addAgainOf(TOMATO, sownIndoorsThenPulled('seedling'));
  const [readded] = keptUnderCover([readdedAsGrowing()], again);
  assert.equal(readded?.current_stage_key, 'seedling');
});

void test('a plant sown indoors and pulled before it was small is added again at the small stage', () => {
  assert.ok(TOMATO !== undefined);
  const again = addAgainOf(TOMATO, sownIndoorsThenPulled('germinated'));
  const [readded] = keptUnderCover([readdedAsGrowing()], again);
  assert.equal(readded?.current_stage_key, 'seedling');
});
