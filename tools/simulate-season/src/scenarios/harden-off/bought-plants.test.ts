import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  plantingSchema,
  readForecast,
  type TaskCandidate,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { replaySeason } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');
const COLD_NIGHT_C = 5;
const WARM_NIGHT_C = 15;
const COLD_NIGHT_DATE = '2027-04-29';
const FULL_RUN_DAYS = 14;
const SHORT_RUN_DAYS = 9;

const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(account);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);

function days(lowOn: (date: string) => number) {
  return recording.days.map((day) =>
    forecastDaySchema.parse({
      ...day,
      temperature_min_c: lowOn(day.date),
      temperature_max_c: 24,
      frost_probability: 0,
      frost_band: 'none',
    }),
  );
}

function firstHardeningCard(
  source: 'seed' | 'seedling',
  lowOn: (date: string) => number,
): TaskCandidate & { readonly on: string } {
  const basil = plantingSchema.parse({
    id: 'basil',
    container_id: 'back-raised-bed',
    crop_slug: 'basil',
    quantity: 2,
    source,
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-03-01',
    started_on: '2027-03-01',
    raised_under_cover: true,
  });
  const space: GardenSpace = { ...account, plantings: [basil] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: days(lowOn) }),
    from: FIRST_DAY,
  });
  const card = season.days
    .flatMap((day) => day.released.map((candidate) => ({ ...candidate, on: day.date })))
    .find((candidate) => candidate.template_id.startsWith('harden_off.first_day'));
  assert.ok(card);
  return card;
}

await test('a bought plant gets the short run when every night ahead is mild', () => {
  const card = firstHardeningCard('seedling', () => WARM_NIGHT_C);
  assert.equal(card.slot_values['hardening_days'], SHORT_RUN_DAYS);
});

await test('a bought tender plant gets the full run when a night ahead is under the cold floor', () => {
  const card = firstHardeningCard('seedling', (date) =>
    date === COLD_NIGHT_DATE ? COLD_NIGHT_C : WARM_NIGHT_C,
  );
  assert.equal(card.slot_values['hardening_days'], FULL_RUN_DAYS);
});

await test('a plant raised at home keeps the full run in mild weather', () => {
  const card = firstHardeningCard('seed', () => WARM_NIGHT_C);
  assert.equal(card.slot_values['hardening_days'], FULL_RUN_DAYS);
});

const LARGEST_STEP_HOURS = 2;
const LAST_DONE_ON = '2027-04-29';
const NEXT_DAY = calendarDay('2027-04-30');

function nextHoursAfter(daysDone: number): unknown {
  const basil = plantingSchema.parse({
    id: 'basil',
    container_id: 'back-raised-bed',
    crop_slug: 'basil',
    quantity: 2,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-03-01',
    started_on: '2027-03-01',
    raised_under_cover: true,
    hardening_off_days_done: daysDone,
    last_hardened_off_on: LAST_DONE_ON,
  });
  const space: GardenSpace = { ...account, plantings: [basil] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: days(() => WARM_NIGHT_C) }),
    from: NEXT_DAY,
  });
  return season.days.flatMap((day) => day.released).find((card) => card.family === 'harden_off')
    ?.slot_values['outdoor_hours'];
}

await test('a run that turns short partway never jumps the hours outside', () => {
  const fourDaysGiven = 4;
  assert.equal(nextHoursAfter(fourDaysGiven), fourDaysGiven + LARGEST_STEP_HOURS);
});

await test('a run early in its days follows the short ramp', () => {
  const oneDayGiven = 1;
  assert.equal(nextHoursAfter(oneDayGiven), oneDayGiven + LARGEST_STEP_HOURS);
});
