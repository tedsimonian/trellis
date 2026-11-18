import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  defaultUnitPreferences,
  forecastSchema,
  type GardenSpace,
  parseIsoDate,
  readForecast,
  type Task,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { TEMPLATES_BY_ID, replaySeason, runDay, synthesise } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');

const [patio, yard] = await loadSpaceFiles([
  'fixtures/minneapolis-raised-bed.yaml',
  'fixtures/minneapolis-cherry-tomato-alone.yaml',
]);
assert.ok(patio);
assert.ok(yard);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast(recording);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(patio, FIRST_DAY);
const units = defaultUnitPreferences(patio.location.country);

function isWatering(templateId: string): boolean {
  return TEMPLATES_BY_ID.get(templateId)?.family === 'water.outdoor';
}

const season = replaySeason({ spaces: [patio], crops, climate, forecast, from: FIRST_DAY });
const firstWatering = season.days
  .flatMap((day) => day.released.map((candidate) => ({ day: day.date, candidate })))
  .find(({ candidate }) => candidate.planting_id !== null && isWatering(candidate.template_id));
assert.ok(firstWatering, 'the patio season releases a watering card');
const { candidate, day } = firstWatering;
const released = parseIsoDate(day);

const moved = patio.plantings.find((planting) => planting.id === candidate.planting_id);
const [pot] = yard.containers;
assert.ok(moved);
assert.ok(pot);
const yardWithThePlant: GardenSpace = {
  ...yard,
  plantings: [...yard.plantings, { ...moved, container_id: pot.id }],
};

function wateringReleasedInTheYard(openTasks: readonly Task[]): number {
  const outcome = runDay({
    at: released,
    today: day,
    units,
    space: yardWithThePlant,
    crops,
    climate,
    forecast,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks,
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.released.filter(
    (one) => one.planting_id === moved?.id && isWatering(one.template_id),
  ).length;
}

void test('a moved plant with a released watering card is not asked to be watered twice', () => {
  const carried: Task = {
    ...synthesise(candidate, released, { units, dateOrder: 'month_first' }),
    garden_space_id: yard.id,
  };
  assert.equal(wateringReleasedInTheYard([]), 1);
  assert.equal(wateringReleasedInTheYard([carried]), 0);
});
