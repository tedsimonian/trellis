import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  type CalendarDay,
  FORECAST_HORIZON_DAYS,
  formatIsoDate,
  type GardenSpace,
  minutesAWeekForTimeBudgetChoice,
  parseIsoDate,
  readForecast,
} from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { planningOpensOn, runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const crops = await loadCropIndex();
const ENOUGH_TIME = minutesAWeekForTimeBudgetChoice('hour_plus');
const PICKING_SINCE = calendarDay('2027-05-20');
const SAID_NOT_YET = calendarDay('2027-06-17');
const SAID_NOT_YET_IN_WINTER = calendarDay('2027-12-20');
const NEXT_YEAR = 2028;

function dayAfter(day: CalendarDay, days: number): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), days));
}

async function bedOf(slug: string, saidNotYetOn: CalendarDay): Promise<GardenSpace> {
  const fixture = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const [first] = fixture.plantings;
  assert.ok(first);
  return {
    ...fixture,
    plantings: [
      {
        ...first,
        id: `planting-${slug}`,
        crop_slug: slug,
        status: 'active',
        current_stage_key: 'harvest',
        stage_entered_on: PICKING_SINCE,
        still_picking_said_on: saidNotYetOn,
      },
    ],
  };
}

async function askedOn(space: GardenSpace, date: CalendarDay): Promise<boolean> {
  const climate = await loadClimate(space, date);
  const reading = readForecast(recording);
  const last = dayAfter(date, FORECAST_HORIZON_DAYS - 1);
  const day = runDay({
    at: parseIsoDate(date),
    today: date,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: { ...reading, days: reading.days.narrowedTo(date, last) },
    forecastReach: 'reaches_today',
    minutesAWeek: ENOUGH_TIME,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
    cardsThisWeek: [],
  });
  return day.released.some((one) => one.family === 'end_of_life');
}

function pickingWindowOf(slug: string): number {
  const crop = crops.get(slug);
  assert.ok(crop);
  return crop.harvest.harvest_window_days.max;
}

await test('a pea answered not yet is asked again one picking window later, not before', async () => {
  const bed = await bedOf('pea', SAID_NOT_YET);
  const window = pickingWindowOf('pea');
  assert.equal(await askedOn(bed, dayAfter(SAID_NOT_YET, window - 1)), false);
  assert.equal(await askedOn(bed, dayAfter(SAID_NOT_YET, window)), true);
});

await test("last year's standing crop is asked the day planning opens", async () => {
  const bed = await bedOf('basil', SAID_NOT_YET_IN_WINTER);
  const cell = await loadClimate(bed, SAID_NOT_YET_IN_WINTER);
  const opens = planningOpensOn(cell, bed, NEXT_YEAR);
  assert.ok(opens < dayAfter(SAID_NOT_YET_IN_WINTER, pickingWindowOf('basil')));
  assert.equal(await askedOn(bed, dayAfter(opens, -1)), false);
  assert.equal(await askedOn(bed, opens), true);
});
