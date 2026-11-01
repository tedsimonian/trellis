import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
  readForecast,
  type CalendarDay,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay, sowingOutlookFor } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from './simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const SETUP_DAY = calendarDay('2027-04-01');

await test('the seed card for lettuce in Minneapolis names the last sowing of the year', async () => {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const result = simulateSeason({
    spaces,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: SETUP_DAY,
    to: calendarDay('2027-04-05'),
  });
  const seedCards = result.resolutions
    .map((entry) => entry.task)
    .filter((task) => task.template_id.startsWith('acquire.seed.sowing_open'));
  assert.ok(seedCards.length > 0);
  for (const card of seedCards) {
    const lastDay = card.slot_values['needed_by'];
    assert.ok(lastDay !== undefined);
    assert.ok(String(lastDay) > '2027-06-30', `${card.id} says ${String(lastDay)}`);
  }
});

await test('the seed card for broccoli in Minneapolis names the last sowing of any route', async () => {
  const today = calendarDay('2027-02-18');
  const [space] = await loadSpaceFiles(['fixtures/minneapolis-broccoli-alone.yaml']);
  assert.ok(space);
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
  const { cell: climate } = await loadGuardedCell(space, today);
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(today, today) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  const seedCards = outcome.tasks.filter((task) => task.template_id === 'acquire.seed.sowing_open');
  assert.equal(seedCards.length, 1);
  const lastDay = String(seedCards[0]?.slot_values['needed_by']);
  assert.ok(lastDay > '2027-04-30', `the card says ${lastDay}`);
});

await test('the day a seed card says to have the seed by is the day the first sowing opens', async () => {
  const [space] = await loadSpaceFiles(['fixtures/minneapolis-broccoli-alone.yaml']);
  assert.ok(space);
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
  const crops = indexCropsBySlug(await loadValidatedCrops());
  const tasksOn = async (today: CalendarDay) => {
    const { cell: climate } = await loadGuardedCell(space, today);
    return runDay({
      at: parseIsoDate(today),
      today,
      units: unitPreferencesFrom(space),
      space: space,
      crops,
      climate,
      forecast: {
        ...recording,
        days: recording.days.narrowedTo(
          today,
          formatIsoDate(addDays(parseIsoDate(today), FORECAST_HORIZON_DAYS - 1)),
        ),
      },
      forecastReach: 'reaches_today',
      minutesAWeek: null,
      openTasks: [],
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedThisWeek: 0,
    });
  };
  const early = await tasksOn(calendarDay('2027-03-03'));
  const seedCards = early.tasks.filter((task) => task.template_id === 'acquire.seed');
  assert.equal(seedCards.length, 1);
  const haveItBy = calendarDay(String(seedCards[0]?.slot_values['needed_by']));
  assert.ok(seedCards[0]);
  assert.equal(lastUsableDate(seedCards[0]), haveItBy);
  const broccoli = crops.get('broccoli');
  assert.ok(broccoli);
  const { cell: climate } = await loadGuardedCell(space, calendarDay('2027-03-03'));
  const outlook = sowingOutlookFor(
    broccoli,
    climate,
    parseIsoDate(calendarDay('2027-03-03')),
    space,
  );
  assert.equal(outlook.kind, 'available');
  assert.ok(outlook.opens !== null);
  assert.equal(formatIsoDate(outlook.opens), haveItBy);
});
