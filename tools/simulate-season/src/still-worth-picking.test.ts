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
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  minutesAWeekForBand,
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
import { runDay, synthesise } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const TEN_MINUTES = minutesAWeekForBand('ten_minutes');

async function questionsOn(
  space: GardenSpace,
  date: CalendarDay,
  edits: Partial<Planting> = {},
  answeredCards: readonly Task[] = [],
) {
  const { cell: climate } = await loadGuardedCell(space, date);
  const reading = readForecast(recording);
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  const day = runDay({
    at: parseIsoDate(date),
    today: date,
    units: unitPreferencesFrom(space),
    space: { ...space, plantings: space.plantings.map((one) => ({ ...one, ...edits })) },
    crops,
    climate,
    forecast: { ...reading, days: reading.days.narrowedTo(date, last) },
    forecastReach: 'reaches_today',
    minutesAWeek: TEN_MINUTES,
    openTasks: answeredCards,
    answered: new Set(answeredCards.map((card) => card.id)),
    unanswered: [],
    releasedThisWeek: 0,
  });
  return day.released.filter((one) => one.family === 'end_of_life');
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

const LETTUCE_BOLTS_FROM_C = 26.7;

function hotFor(date: string): boolean {
  const day = recording.days.find((one) => one.date === date);
  assert.ok(day, `the recording holds ${date}`);
  return day.temperature_max_c >= LETTUCE_BOLTS_FROM_C;
}

await test('a crop that bolts is asked on the first day after the heat run, not during it', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const [card] = await questionsOn(space, HOT_DAY);
  assert.ok(card);
  assert.equal(card.template_id, 'end_of_life.is_it_finished.after_heat');
  const opens = formatIsoDate(card.window_start);
  const lastHotDay = formatIsoDate(addDays(card.window_start, -1));
  assert.ok(opens > HOT_DAY);
  assert.equal(hotFor(lastHotDay), true);
  assert.equal(hotFor(opens), false);
  for (let day = parseIsoDate(HOT_DAY); formatIsoDate(day) <= lastHotDay; day = addDays(day, 1)) {
    assert.equal(hotFor(formatIsoDate(day)), true);
  }
});

await test('the question after a heat run is its headline alone', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const [card] = await questionsOn(space, HOT_DAY);
  assert.ok(card);
  const task = synthesise(card, parseIsoDate(HOT_DAY), unitPreferencesFrom(space), 'month_first');
  assert.equal(task.headline, 'Is the lettuce still worth picking?');
  assert.equal(task.card_body, '');
});

await test('an answer to the long-range question does not stop the question after a heat run', async () => {
  const [card] = await questionsOn(await bedOf('lettuce', '2027-06-10'), HOT_DAY, {
    still_picking_said_on: calendarDay('2027-06-18'),
  });
  assert.ok(card);
  assert.equal(card.template_id, 'end_of_life.is_it_finished.after_heat');
});

await test('an answer after an earlier heat run does not stop the question after the next', async () => {
  const [card] = await questionsOn(await bedOf('lettuce', '2027-06-01'), HOT_DAY, {
    still_picking_said_on: calendarDay('2027-06-03'),
  });
  assert.ok(card);
  assert.equal(card.template_id, 'end_of_life.is_it_finished.after_heat');
});

await test('an answer given once the heat run is over is the one ask for that run', async () => {
  const space = await bedOf('lettuce', '2027-06-10');
  const [card] = await questionsOn(space, HOT_DAY);
  assert.ok(card);
  const asked = await questionsOn(space, HOT_DAY, {
    still_picking_said_on: calendarDay(formatIsoDate(card.window_start)),
  });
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
  const card = synthesise(longRange, parseIsoDate(answeredOn), unitPreferencesFrom(space), 'month_first');
  const [afterHeat] = await questionsOn(space, HOT_DAY, { still_picking_said_on: answeredOn }, [
    card,
  ]);
  assert.ok(afterHeat);
  assert.equal(afterHeat.template_id, 'end_of_life.is_it_finished.after_heat');
});
