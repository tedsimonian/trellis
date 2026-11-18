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
import { isTemplateId, retell, runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { type BehaviourName } from '../../behaviour.js';
import { simulateSeason } from '../../simulate.js';

const PLANT_OUT_DAY = '2027-05-05';

const BOUGHT_ON = calendarDay('2027-04-20');

const LIST_OPENS_EARLY = calendarDay('2027-04-10');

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

async function seasonOf(
  from: CalendarDay,
  to: CalendarDay,
  behaviour: BehaviourName,
): Promise<readonly Task[]> {
  const space = await seedlingSpaceFor('planned');
  const { cell: climate } = await loadGuardedCell(space, from);
  const season = simulateSeason({
    spaces: [space],
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording: await recordedForecast(),
    units: unitPreferencesFrom(space),
    timeBudget: 'hour_plus',
    behaviour,
    seed: 'trellis',
    from,
    to,
  });
  return season.resolutions.map((entry) => entry.task);
}

function isBuyPlantCard(task: Task): boolean {
  return task.template_id.startsWith('acquire.plant');
}

async function dayBeforeHardeningStarts(): Promise<{ buy: Task; dayBefore: CalendarDay }> {
  const cards = await seasonOf(LIST_OPENS_EARLY, calendarDay('2027-05-01'), 'diligent');
  const buy = cards.find(isBuyPlantCard);
  const firstHardening = cards.find((task) => task.template_id.startsWith('harden_off'));
  assert.ok(buy && firstHardening);
  return { buy, dayBefore: formatIsoDate(addDays(firstHardening.window_start, -1)) };
}

await test('a bought plant asked for before its hardening is due the day before hardening starts', async () => {
  const { buy, dayBefore } = await dayBeforeHardeningStarts();
  assert.equal(lastUsableDate(buy), dayBefore);
  assert.equal(buy.slot_values['needed_by'], dayBefore);
  assert.notEqual(formatIsoDate(buy.window_start), dayBefore);
  assert.doesNotMatch(buy.card_body, /today/);
});

await test('on the day before hardening starts the buy card says to get them today', async () => {
  const { dayBefore } = await dayBeforeHardeningStarts();
  const buy = (await buyCardsOn(dayBefore)).find(isBuyPlantCard);
  assert.ok(buy);
  assert.equal(lastUsableDate(buy), dayBefore);
  assert.equal(buy.card_body, 'Get them today. Hardening starts tomorrow.');
});

await test('once hardening could already start, one undated buy card stands for days', async () => {
  const lastDay = calendarDay('2027-04-23');
  const cards = (await seasonOf(RUN_OPEN_DAY, lastDay, 'absent')).filter(isBuyPlantCard);
  const [buy] = cards;
  assert.equal(cards.length, 1);
  assert.ok(buy);
  assert.ok(lastUsableDate(buy) > lastDay);
  assert.equal(buy.slot_values['needed_by'], undefined);
  assert.match(buy.instructions, /as soon as you can/);
  assert.doesNotMatch(`${buy.card_body}\n${buy.instructions}`, /today|tomorrow/);
});

await test('a stored card under a retired last-day id still reads as the standing buy card', async () => {
  const cards = (await seasonOf(RUN_OPEN_DAY, RUN_OPEN_DAY, 'absent')).filter(isBuyPlantCard);
  const [buy] = cards;
  assert.ok(buy);
  const space = await seedlingSpaceFor('planned');
  const retired = `${buy.template_id}.last_day`;
  assert.ok(isTemplateId(retired));
  const stored = { ...buy, template_id: retired, card_body: '', instructions: '' };
  const copy = retell(stored, { units: unitPreferencesFrom(space), dateOrder: 'month_first' });
  assert.equal(copy.card_body, buy.card_body);
  assert.equal(copy.instructions, buy.instructions);
});
