import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  FORECAST_HORIZON_DAYS,
  lastUsableDate,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  minutesAWeekForTimeBudgetChoice,
  parseIsoDate,
  type Planting,
  readForecast,
  type Task,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { plantingIdsWateredBy, runDay, synthesise } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const TEN_MINUTES = minutesAWeekForTimeBudgetChoice('ten_minutes');

interface Remembered {
  readonly edits?: Partial<Planting>;
  readonly answeredCards?: readonly Task[];
  readonly recentlyReleased?: readonly Task[];
  readonly openCards?: readonly Task[];
  readonly pickedThisWeek?: readonly Task[];
}

async function passOn(space: GardenSpace, date: CalendarDay, remembered: Remembered = {}) {
  const {
    edits = {},
    answeredCards = [],
    recentlyReleased = [],
    openCards = [],
    pickedThisWeek = [],
  } = remembered;
  const { cell: climate } = await loadGuardedCell(space, date);
  const reading = readForecast(recording);
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  return runDay({
    at: parseIsoDate(date),
    today: date,
    units: unitPreferencesFrom(space),
    space: { ...space, plantings: space.plantings.map((one) => ({ ...one, ...edits })) },
    crops,
    climate,
    forecast: { ...reading, days: reading.days.narrowedTo(date, last) },
    forecastReach: 'reaches_today',
    minutesAWeek: TEN_MINUTES,
    openTasks: [...answeredCards, ...openCards],
    recentlyReleased: [...recentlyReleased, ...answeredCards],
    answered: new Set(answeredCards.map((card) => card.id)),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
    cardsThisWeek: pickedThisWeek,
  });
}

async function questionsOn(
  space: GardenSpace,
  date: CalendarDay,
  edits: Partial<Planting> = {},
  remembered: Omit<Remembered, 'edits'> = {},
) {
  const pickedThisWeek = await harvestCardsOn(space, date, edits);
  const day = await passOn(space, date, { pickedThisWeek, ...remembered, edits });
  return day.released.filter((one) => one.family === 'end_of_life');
}

async function harvestCardsOn(
  space: GardenSpace,
  date: CalendarDay,
  edits: Partial<Planting> = {},
) {
  const day = await passOn(space, date, { edits });
  return day.tasks.filter((task) => task.template_id.startsWith('harvest.'));
}

async function bedOf(slug: string, pickingSince: string): Promise<GardenSpace> {
  const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(fixture);
  const [first] = fixture.plantings;
  assert.ok(first);
  const planting: Planting = {
    ...first,
    id: `planting-${slug}`,
    crop_slug: slug,
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: calendarDay(pickingSince),
  };
  return { ...fixture, plantings: [planting] };
}

const HOT_DAY = calendarDay('2027-06-19');
const COOL_DAY = calendarDay('2027-05-20');

await test('a crop with no trusted picking window is asked at the top of its range', async () => {
  const [card] = await questionsOn(await bedOf('lettuce', '2027-04-01'), COOL_DAY);
  assert.ok(card);
  assert.equal(card.template_id, 'end_of_life.is_it_finished.long_picking');
  assert.equal(card.slot_values['picking_days'], 49);
});

await test('a crop inside the top of its range is not asked', async () => {
  const asked = await questionsOn(await bedOf('lettuce', '2027-04-15'), COOL_DAY);
  assert.deepEqual(asked, []);
});

const DAY_AFTER_THE_RUN = calendarDay('2027-06-24');

async function heatCardsOn(space: GardenSpace, date: CalendarDay) {
  const day = await passOn(space, date);
  return day.tasks.filter((task) => task.template_id.startsWith('heat.protect'));
}

await test('a crop that bolts is not asked while a heat run is under way', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const day = await passOn(space, HOT_DAY);
  assert.deepEqual(
    day.released.filter((one) => one.family === 'end_of_life'),
    [],
  );
  assert.ok(day.tasks.some((task) => task.template_id.startsWith('heat.protect')));
});

await test('a crop that bolts is asked on the first pass after the heat run', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const heat = await heatCardsOn(space, HOT_DAY);
  const [card] = await questionsOn(space, DAY_AFTER_THE_RUN, {}, { recentlyReleased: heat });
  assert.ok(card);
  assert.equal(card.template_id, 'end_of_life.is_it_finished.after_heat');
  assert.equal(formatIsoDate(card.window_start), DAY_AFTER_THE_RUN);
});

await test('a cool day with no heat run remembered is not asked about', async () => {
  const asked = await questionsOn(await bedOf('lettuce', '2027-06-10'), DAY_AFTER_THE_RUN);
  assert.deepEqual(asked, []);
});

await test('the question after a heat run gives the reason for asking', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const heat = await heatCardsOn(space, HOT_DAY);
  const [card] = await questionsOn(space, DAY_AFTER_THE_RUN, {}, { recentlyReleased: heat });
  assert.ok(card);
  const task = synthesise(card, parseIsoDate(DAY_AFTER_THE_RUN), {
    units: unitPreferencesFrom(space),
    dateOrder: 'month_first',
  });
  assert.equal(task.headline, 'Is the lettuce still worth picking?');
  assert.equal(task.card_body, 'Hot weather can end the picking. Taste one first.');
});

await test('an answer to the long-range question does not stop the question after a heat run', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const heat = await heatCardsOn(space, HOT_DAY);
  const [card] = await questionsOn(
    space,
    DAY_AFTER_THE_RUN,
    { still_picking_said_on: calendarDay('2027-06-18') },
    { recentlyReleased: heat },
  );
  assert.ok(card);
  assert.equal(card.template_id, 'end_of_life.is_it_finished.after_heat');
});

await test('an answer given once the heat run is over is the one ask for that run', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const heat = await heatCardsOn(space, HOT_DAY);
  const asked = await questionsOn(
    space,
    calendarDay('2027-06-25'),
    { still_picking_said_on: DAY_AFTER_THE_RUN },
    { recentlyReleased: heat },
  );
  assert.deepEqual(asked, []);
});

await test('a crop that does not bolt is not asked in a heat run', async () => {
  const asked = await questionsOn(await bedOf('cherry-tomato', '2027-06-10'), HOT_DAY);
  assert.deepEqual(asked, []);
});

await test('a gardener who said there is more to come is not asked again', async () => {
  const space = await bedOf('lettuce', '2027-04-01');
  const asked = await questionsOn(space, COOL_DAY, {
    still_picking_said_on: calendarDay('2027-05-18'),
  });
  assert.deepEqual(asked, []);
});

await test('an answer given before the top of the range does not stop the question there', async () => {
  const space = await bedOf('lettuce', '2027-04-01');
  const [card] = await questionsOn(space, COOL_DAY, {
    still_picking_said_on: calendarDay('2027-05-01'),
  });
  assert.ok(card);
  assert.equal(card.template_id, 'end_of_life.is_it_finished.long_picking');
});

await test('a heat run that runs past the forecast is not asked about yet', async () => {
  const asked = await questionsOn(await bedOf('lettuce', '2027-07-15'), calendarDay('2027-07-22'));
  assert.deepEqual(asked, []);
});

await test('an answered long-range card does not hold back the question after a heat run', async () => {
  const space = await bedOf('lettuce', '2027-05-07');
  const answeredOn = calendarDay('2027-06-18');
  const [longRange] = await questionsOn(space, answeredOn);
  assert.ok(longRange);
  assert.equal(longRange.template_id, 'end_of_life.is_it_finished.long_picking');
  const card = synthesise(longRange, parseIsoDate(answeredOn), {
    units: unitPreferencesFrom(space),
    dateOrder: 'month_first',
  });
  const heat = await heatCardsOn(space, HOT_DAY);
  const [afterHeat] = await questionsOn(
    space,
    DAY_AFTER_THE_RUN,
    { still_picking_said_on: answeredOn },
    { answeredCards: [card], recentlyReleased: heat },
  );
  assert.ok(afterHeat);
  assert.equal(afterHeat.template_id, 'end_of_life.is_it_finished.after_heat');
});

function harvestTakesIn(day: Awaited<ReturnType<typeof passOn>>, planting: Planting): boolean {
  return day.released.some(
    (one) => one.family === 'harvest' && plantingIdsWateredBy(one).includes(planting.id),
  );
}

async function longRangeCardOn(space: GardenSpace, date: CalendarDay): Promise<Task> {
  const [question] = await questionsOn(space, date);
  assert.ok(question);
  return synthesise(question, parseIsoDate(date), {
    units: unitPreferencesFrom(space),
    dateOrder: 'month_first',
  });
}

await test('the long-range question goes out ahead of the harvest round', async () => {
  const space = await bedOf('lettuce', '2027-04-01');
  const [lettuce] = space.plantings;
  assert.ok(lettuce);
  const day = await passOn(space, COOL_DAY);
  assert.equal(day.released.filter((one) => one.family === 'end_of_life').length, 1);
  assert.equal(harvestTakesIn(day, lettuce), false);
});

await test('the long-range question goes out while a harvest card for the plant is open', async () => {
  const space = await bedOf('lettuce', '2027-04-01');
  const firstAsked = calendarDay('2027-05-14');
  const harvest = await harvestCardsOn(space, calendarDay('2027-05-12'));
  assert.ok(harvest.some((card) => lastUsableDate(card) >= firstAsked));
  const asked = await questionsOn(space, firstAsked, {}, { openCards: harvest });
  assert.equal(asked.length, 1);
});

await test('a plant is left out of the harvest round while its question is open', async () => {
  const space = await bedOf('lettuce', '2027-04-01');
  const [lettuce] = space.plantings;
  assert.ok(lettuce);
  const question = await longRangeCardOn(space, COOL_DAY);
  const day = await passOn(space, calendarDay('2027-05-23'), {
    openCards: [question],
    recentlyReleased: [question],
  });
  assert.equal(harvestTakesIn(day, lettuce), false);
  assert.deepEqual(
    day.released.filter((one) => one.family === 'end_of_life'),
    [],
  );
});

await test('a plant whose question expired unanswered is back in the harvest round', async () => {
  const space = await bedOf('lettuce', '2027-04-01');
  const [lettuce] = space.plantings;
  assert.ok(lettuce);
  const question = await longRangeCardOn(space, COOL_DAY);
  const day = await passOn(space, calendarDay('2027-05-28'), {
    openCards: [question],
    recentlyReleased: [question],
  });
  assert.equal(harvestTakesIn(day, lettuce), true);
  assert.deepEqual(
    day.released.filter((one) => one.family === 'end_of_life'),
    [],
  );
});
