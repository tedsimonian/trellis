import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  forecastSchema,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
  readForecast,
  type CalendarDay,
  type Container,
  type Forecast,
  type GardenSpace,
  type Task,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const PLANT_OUT_DAY = '2027-05-05';

const BOUGHT_ON = calendarDay('2027-04-20');

const RUN_OPEN_DAY = calendarDay('2027-04-21');

const RECORDING_FILE = '44.98_-93.26_2027-03-01.json';

type Start = 'planned' | 'bought';

async function seedlingSpaceFor(start: Start): Promise<GardenSpace> {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(loaded);
  const [bed] = loaded.containers;
  assert.ok(bed);
  const planter: Container = { ...bed, kind: 'container', volume_l: 40 };
  delete planter.growing_medium;
  return {
    ...loaded,
    containers: [planter],
    plantings: loaded.plantings.map((planting) => ({
      ...planting,
      source: 'seedling' as const,
      ...(start === 'planned'
        ? { status: 'planned' as const }
        : {
            status: 'active' as const,
            current_stage_key: 'seedling' as const,
            started_on: BOUGHT_ON,
            stage_entered_on: BOUGHT_ON,
          }),
    })),
  };
}

async function recordedForecast(): Promise<Forecast> {
  return forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, RECORDING_FILE), 'utf8')),
  );
}

async function buyCardsOn(day: CalendarDay, start: Start = 'planned'): Promise<readonly Task[]> {
  const space = await seedlingSpaceFor(start);
  const recording = readForecast(await recordedForecast());
  const { cell: climate } = await loadGuardedCell(space, day);
  const outcome = runDay({
    at: parseIsoDate(day),
    today: day,
    units: unitPreferencesFrom(space),
    space,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(day, day) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks;
}

function neededByOf(tasks: readonly Task[], templateStem: string): unknown {
  const card = tasks.find((task) => task.template_id.startsWith(templateStem));
  assert.ok(card, templateStem);
  return card.slot_values['needed_by'];
}

await test('four weeks before the tomato goes out, its stake card has not come yet', async () => {
  const cards = await buyCardsOn(calendarDay('2027-04-08'));
  assert.equal(
    cards.find((task) => task.template_id.startsWith('acquire.support')),
    undefined,
  );
});

await test('on 2027-04-22 the stake is to be bought by the day the tomato goes out', async () => {
  const cards = await buyCardsOn(calendarDay('2027-04-22'));
  assert.equal(neededByOf(cards, 'acquire.support'), PLANT_OUT_DAY);
});

for (const day of ['2027-04-08', '2027-04-22']) {
  await test(`on ${day} the potting mix is to be bought by the day the tomato moves in`, async () => {
    const cards = await buyCardsOn(calendarDay(day));
    assert.equal(neededByOf(cards, 'acquire.growing_medium'), PLANT_OUT_DAY);
  });
}

await test('a tomato bought as a seedling and still indoors gets its stake card before it goes out', async () => {
  const cards = await buyCardsOn(calendarDay('2027-04-22'), 'bought');
  assert.equal(neededByOf(cards, 'acquire.support'), PLANT_OUT_DAY);
});

await test('a bought plant asked for once its hardening could start is due the day before hardening starts', async () => {
  const space = await seedlingSpaceFor('planned');
  const { cell: climate } = await loadGuardedCell(space, RUN_OPEN_DAY);
  const season = simulateSeason({
    spaces: [space],
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording: await recordedForecast(),
    units: unitPreferencesFrom(space),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: RUN_OPEN_DAY,
    to: calendarDay('2027-04-28'),
  });
  const cards = season.resolutions.map((entry) => entry.task);
  const buy = cards.find((task) => task.template_id.startsWith('acquire.plant'));
  const firstHardening = cards.find((task) => task.template_id.startsWith('harden_off'));
  assert.ok(buy && firstHardening);
  assert.equal(lastUsableDate(buy), formatIsoDate(addDays(firstHardening.window_start, -1)));
  assert.equal(buy.card_body, 'Get them today. Hardening starts tomorrow.');
});
