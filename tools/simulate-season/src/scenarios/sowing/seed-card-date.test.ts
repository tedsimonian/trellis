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
import { familyOf, runDay, sowingOutlookFor, templateIdOf } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const SETUP_DAY = calendarDay('2027-04-09');

await test('the seed card for lettuce in Minneapolis is needed by the last day of the sowing it serves', async () => {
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
    to: calendarDay('2027-04-12'),
  });
  const tasks = result.resolutions.map((entry) => entry.task);
  const seedCards = tasks.filter((task) => task.template_id.startsWith('acquire.seed.sowing_open'));
  assert.ok(seedCards.length > 0);
  for (const card of seedCards) {
    const sowing = tasks.find(
      (task) =>
        task.planting_id === card.planting_id && familyOf(templateIdOf(task)).startsWith('sow.'),
    );
    assert.ok(sowing, card.id);
    assert.equal(card.slot_values['needed_by'], lastUsableDate(sowing), card.id);
  }
});

await test('a seed card and the sowing beside it name the same last day when they are released on different days', async () => {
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
    behaviour: 'absent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: calendarDay('2027-05-31'),
  });
  const tasks = result.resolutions.map((entry) => entry.task);
  const seedCards = tasks.filter((task) => task.template_id.startsWith('acquire.seed.sowing_open'));
  assert.ok(seedCards.length > 1);
  for (const card of seedCards) {
    const beside = tasks.filter(
      (task) =>
        task.planting_id === card.planting_id &&
        familyOf(templateIdOf(task)).startsWith('sow.') &&
        task.window_start < card.window_end &&
        card.window_start < task.window_end,
    );
    for (const sowing of beside) {
      assert.equal(card.slot_values['needed_by'], lastUsableDate(sowing), card.id);
    }
  }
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
    { crop: broccoli, climate, place: space },
    parseIsoDate(calendarDay('2027-03-03')),
  );
  assert.equal(outlook.kind, 'available');
  assert.ok(outlook.opens !== null);
  assert.equal(formatIsoDate(outlook.opens), haveItBy);
});

await test('on setup day no supply card is due after the sowing it serves', async () => {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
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
    to: calendarDay('2027-04-12'),
  });
  const tasks = result.resolutions.map((entry) => entry.task);
  const supplies = tasks.filter((task) =>
    /^acquire\.(seed|growing_medium)\./.test(task.template_id),
  );
  assert.ok(supplies.length > 0);
  for (const supply of supplies) {
    for (const sowing of tasks.filter(
      (task) =>
        task.planting_id === supply.planting_id && familyOf(templateIdOf(task)).startsWith('sow.'),
    )) {
      assert.ok(lastUsableDate(supply) <= lastUsableDate(sowing), supply.id);
    }
  }
});
