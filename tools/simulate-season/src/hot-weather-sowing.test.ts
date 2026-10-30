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
const hot = readForecast({
  ...recording,
  days: recording.days.map((day) => ({ ...day, temperature_max_c: HOT_HIGH_C })),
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

void test('a direct sowing is held while the forecast high is above what the seed germinates in', () => {
  const mildOutcome = runOn(unsownCarrot, DIRECT_DAY, mild);
  assert.ok(mildOutcome.tasks.some((task) => task.template_id.startsWith('sow.direct')));

  const hotOutcome = runOn(unsownCarrot, DIRECT_DAY, hot);
  assert.equal(
    hotOutcome.tasks.some((task) => task.template_id.startsWith('sow.direct')),
    false,
  );
  const reasons = hotOutcome.held
    .filter((held) => held.family === 'sow.direct')
    .map((held) => held.reason);
  assert.equal(reasons.length, 1);
  assert.match(reasons[0] ?? '', /forecast high of .* is at or above/);
});

void test('the next batch is held while the forecast high is above what the seed germinates in', () => {
  const mildOutcome = runOn(beansSownJune, SUCCESSION_DAY, mild);
  assert.ok(mildOutcome.tasks.some((task) => task.template_id.startsWith('sow.succession')));

  const hotOutcome = runOn(beansSownJune, SUCCESSION_DAY, hot);
  assert.equal(
    hotOutcome.tasks.some((task) => task.template_id.startsWith('sow.succession')),
    false,
  );
  assert.ok(
    hotOutcome.held.some(
      (held) => held.family === 'sow.succession' && held.reason.includes('forecast high of'),
    ),
  );
});
