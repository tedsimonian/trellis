import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  type CalendarDay,
  defaultUnitPreferences,
  formatIsoDate,
  parseIsoDate,
  readForecast,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { loadSpaceFile } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const FIRST_DAY = calendarDay('2027-03-01');

const alone = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
const [firstPlanting] = alone.plantings;
assert.ok(firstPlanting);
const tomato: Planting = firstPlanting;
const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const forecast = readForecast(recording);
const crops = await loadCropIndex();
const climate = await loadClimate(alone, FIRST_DAY);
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
