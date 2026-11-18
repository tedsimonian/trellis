import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, plantingSchema, type CalendarDay } from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';

import { simulateSeason, type Resolution, type SeasonResult } from '../../simulate.js';
import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

async function seasonFrom(bought: CalendarDay): Promise<SeasonResult> {
  const fixture = await loadSpaceFile('fixtures/minneapolis-bought-plants.yaml');
  const tomato = {
    container_id: 'bought-grow-bags',
    crop_slug: 'cherry-tomato',
    quantity: 2,
    source: 'seedling',
    current_stage_key: 'seedling',
    stage_entered_on: bought,
  };
  const space = {
    ...fixture,
    plantings: [
      plantingSchema.parse({ ...tomato, id: 'tomato-to-collect', status: 'planned' }),
      plantingSchema.parse({
        ...tomato,
        id: 'tomato-collected',
        status: 'active',
        started_on: bought,
        supply_marks: [{ supply: 'plant', mark: 'have_it' }],
      }),
    ],
  };
  const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
  const climate = await loadClimate(space, bought);
  return simulateSeason({
    spaces: [space],
    crops: await loadCropIndex(),
    climate,
    recording,
    units: unitPreferencesFrom(space),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: bought,
    to: bought,
  });
}

async function tooLateFamilies(bought: CalendarDay): Promise<readonly string[]> {
  const result = await seasonFrom(bought);
  return [
    ...new Set(
      result.held
        .filter((entry) => entry.note?.kind === 'too_late_to_crop')
        .map((entry) => entry.family),
    ),
  ].sort();
}

await test('a tomato bought in late August in Minneapolis is too late to crop', async () => {
  assert.deepEqual(await tooLateFamilies(calendarDay('2027-08-20')), [
    'acquire',
    'harden_off',
    'transplant',
  ]);
});

await test('the same tomato bought in spring is not held as too late', async () => {
  assert.deepEqual(await tooLateFamilies(calendarDay('2027-04-20')), []);
});

await test('a tomato chosen after the first frost is planned for next season', async () => {
  assert.deepEqual(await tooLateFamilies(calendarDay('2027-10-20')), []);
});

function sentForAStake(entry: Resolution): boolean {
  return entry.task.template_id === 'acquire.support';
}

await test('a tomato too late to crop is not sent for a stake', async () => {
  const result = await seasonFrom(calendarDay('2027-07-10'));
  assert.deepEqual(
    result.resolutions.filter((entry) => sentForAStake(entry)),
    [],
  );
});

await test('a tomato that can still crop is sent for a stake', async () => {
  const result = await seasonFrom(calendarDay('2027-07-01'));
  assert.ok(result.resolutions.some((entry) => sentForAStake(entry)));
});
