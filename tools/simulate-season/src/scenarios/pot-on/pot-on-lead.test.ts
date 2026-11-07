import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  defaultUnitPreferences,
  forecastSchema,
  formatIsoDate,
  parseIsoDate,
  readForecast,
  type GardenSpace,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');

const [alone] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(alone);
const [tomato] = alone.plantings;
assert.ok(tomato);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast(recording);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(alone, FIRST_DAY);
const units = defaultUnitPreferences(alone.location.country);

const seedling: GardenSpace = {
  ...alone,
  plantings: [
    {
      ...tomato,
      source: 'seedling',
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: FIRST_DAY,
      raised_under_cover: true,
    },
  ],
};

function potOnOn(day: CalendarDay): 'released' | 'held' | 'absent' {
  const outcome = runDay({
    at: parseIsoDate(day),
    today: day,
    units,
    space: seedling,
    crops,
    climate,
    forecast,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  if (outcome.released.some((one) => one.family === 'pot_on')) return 'released';
  return outcome.held.some((one) => one.family === 'pot_on') ? 'held' : 'absent';
}

const days = Array.from({ length: 100 }, (_, index) =>
  calendarDay(formatIsoDate(addDays(parseIsoDate('2027-03-01'), index))),
);

void test('a seedling is potted on early but not in the two weeks before planting out', () => {
  const states = days.map(potOnOn);
  const firstHeld = states.indexOf('held');
  assert.equal(states[0], 'released');
  assert.ok(firstHeld > 0, 'pot-on is held once planting out is close');
  assert.ok(
    states.slice(firstHeld).every((state) => state === 'held'),
    'pot-on never comes back after it is held',
  );
});
