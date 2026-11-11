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
  type Planting,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');

const [alone] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(alone);
const [firstPlanting] = alone.plantings;
assert.ok(firstPlanting);
const tomato: Planting = firstPlanting;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast(recording);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(alone, FIRST_DAY);
const units = defaultUnitPreferences(alone.location.country);

function seedlingWith(supplyMarks: Planting['supply_marks']): GardenSpace {
  return {
    ...alone,
    plantings: [
      {
        ...tomato,
        source: 'seedling',
        supply_marks: supplyMarks,
        status: 'active',
        current_stage_key: 'seedling',
        stage_entered_on: FIRST_DAY,
        raised_under_cover: true,
      },
    ],
  };
}

function potOnOn(space: GardenSpace, day: CalendarDay): 'released' | 'held' | 'absent' {
  const outcome = runDay({
    at: parseIsoDate(day),
    today: day,
    units,
    space,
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

void test('a seedling already growing is potted on early but not in the two weeks before planting out', () => {
  const states = days.map((day) => potOnOn(seedlingWith([]), day));
  const firstHeld = states.indexOf('held');
  assert.equal(states[0], 'released');
  assert.ok(firstHeld > 0, 'pot-on is held once planting out is close');
  assert.ok(
    states.slice(firstHeld).every((state) => state === 'held'),
    'pot-on never comes back after it is held',
  );
});

void test('a bought plant is never potted on', () => {
  const bought = seedlingWith([{ supply: 'plant', mark: 'have_it' }]);
  const states = days.map((day) => potOnOn(bought, day));
  assert.ok(states.every((state) => state === 'held'));
});
