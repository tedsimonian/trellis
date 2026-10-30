import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  defaultUnitPreferences,
  forecastSchema,
  parseIsoDate,
  positiveInt,
  readForecast,
  type CalendarDay,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const HOT_HIGH_C = 38;

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
assert.ok(bed);
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
const template: Planting = firstPlanting;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const mild = readForecast(recording);
const hotSoil = readForecast({
  ...recording,
  days: recording.days.map((day) => ({ ...day, soil_temperature_c: HOT_HIGH_C })),
});
const warmAirCoolSoil = readForecast({
  ...recording,
  days: recording.days.map((day) => ({ ...day, temperature_max_c: HOT_HIGH_C })),
});
const hotAirNoSoil = readForecast({
  ...recording,
  days: recording.days.map((day) => ({
    ...day,
    temperature_max_c: HOT_HIGH_C,
    soil_temperature_c: null,
  })),
});
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, calendarDay('2027-03-01'));
const units = defaultUnitPreferences(bed.location.country);

function runOn(space: GardenSpace, today: CalendarDay, forecast: typeof mild) {
  return runDay({
    at: parseIsoDate(today),
    today,
    units,
    space,
    crops,
    climate,
    forecast,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    answered: new Set(),
    unanswered: [],
    releasedThisWeek: 0,
  });
}

function spaceWith(planting: Partial<Planting>): GardenSpace {
  assert.ok(bed);
  return { ...bed, plantings: [{ ...template, ...planting }] };
}

const unsownCarrot = spaceWith({
  crop_slug: 'carrot',
  status: 'planned',
  current_stage_key: 'sown',
  stage_entered_on: calendarDay('2027-03-01'),
  raised_under_cover: false,
  started_on: undefined,
});

const beansSownJune = spaceWith({
  crop_slug: 'bush-bean',
  cultivar: undefined,
  quantity: positiveInt(12),
  current_stage_key: 'vegetative',
  stage_entered_on: calendarDay('2027-06-15'),
  started_on: calendarDay('2027-06-01'),
  last_watered_on: calendarDay('2027-06-15'),
});

const DIRECT_DAY = calendarDay('2027-05-10');
const SUCCESSION_DAY = calendarDay('2027-06-25');

function sows(outcome: ReturnType<typeof runOn>, family: string): boolean {
  return outcome.tasks.some((task) => task.template_id.startsWith(family));
}

function heldFor(outcome: ReturnType<typeof runOn>, family: string): string[] {
  return outcome.held.filter((held) => held.family === family).map((held) => held.reason);
}

void test('a direct sowing is held while the forecast soil is above what the seed germinates in', () => {
  assert.ok(sows(runOn(unsownCarrot, DIRECT_DAY, mild), 'sow.direct'));

  const outcome = runOn(unsownCarrot, DIRECT_DAY, hotSoil);
  assert.equal(sows(outcome, 'sow.direct'), false);
  const reasons = heldFor(outcome, 'sow.direct');
  assert.equal(reasons.length, 1);
  assert.match(reasons[0] ?? '', /forecast soil temperature of .* is at or above/);
});

void test('a direct sowing is not held for a hot afternoon while the forecast soil stays cool', () => {
  assert.ok(sows(runOn(unsownCarrot, DIRECT_DAY, warmAirCoolSoil), 'sow.direct'));
});

void test('a direct sowing is held on the forecast high where the forecast has no soil temperature', () => {
  const outcome = runOn(unsownCarrot, DIRECT_DAY, hotAirNoSoil);
  assert.equal(sows(outcome, 'sow.direct'), false);
  const reasons = heldFor(outcome, 'sow.direct');
  assert.equal(reasons.length, 1);
  assert.match(reasons[0] ?? '', /forecast high of .* is at or above/);
});

void test('the next batch is held while the forecast soil is above what the seed germinates in', () => {
  assert.ok(sows(runOn(beansSownJune, SUCCESSION_DAY, mild), 'sow.succession'));

  const outcome = runOn(beansSownJune, SUCCESSION_DAY, hotSoil);
  assert.equal(sows(outcome, 'sow.succession'), false);
  assert.ok(
    heldFor(outcome, 'sow.succession').some((reason) =>
      reason.includes('forecast soil temperature of'),
    ),
  );
});
