import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type ForecastDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  HEADLINE_MAX_CHARS,
  parseIsoDate,
  positiveInt,
  type Planting,
  readForecast,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { plantingIdsWateredBy, replaySeason, runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-05-15');
const FROST_NIGHT = '2027-05-20';
const SECOND_NIGHT = '2027-05-16';

const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(account);
const garden: GardenSpace = account;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-03-01'));

const warmNights: ForecastDay[] = recording.days.map((day) =>
  forecastDaySchema.parse({
    ...day,
    temperature_min_c: 15,
    frost_probability: 0,
    frost_band: 'none',
  }),
);

function elevatedFrostOn(date: string): ForecastDay[] {
  return warmNights.map((day) =>
    day.date === date
      ? forecastDaySchema.parse({
          ...day,
          temperature_min_c: 0,
          frost_probability: 0.5,
          frost_band: 'elevated',
          frost_probability_resolution: 'ensemble',
        })
      : day,
  );
}

function frostOn(date: string): ForecastDay[] {
  return warmNights.map((day) =>
    day.date === date
      ? forecastDaySchema.parse({
          ...day,
          temperature_min_c: -3,
          frost_probability: 1,
          frost_band: 'high',
          frost_probability_resolution: 'ensemble',
        })
      : day,
  );
}

function plantingOf(slug: string, change: Partial<Planting>): Planting {
  const [first] = garden.plantings;
  assert.ok(first);
  return {
    ...first,
    id: `planting-${slug}`,
    crop_slug: slug,
    quantity: positiveInt(3),
    source: 'seed',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: calendarDay('2027-05-01'),
    started_on: calendarDay('2027-03-15'),
    last_watered_on: undefined,
    raised_under_cover: true,
    ...change,
  };
}

function released(
  plantings: readonly Planting[],
  days: readonly ForecastDay[],
): readonly (TaskCandidate & { readonly on: string })[] {
  const space: GardenSpace = { ...garden, plantings: [...plantings] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: [...days] }),
    from: FIRST_DAY,
  });
  return season.days.flatMap((day) =>
    day.released.map((candidate) => ({ ...candidate, on: day.date })),
  );
}

const HARDENED = { hardening_off_days_done: 14, last_hardened_off_on: calendarDay('2027-05-14') };

function withLow(date: string, lowC: number): ForecastDay[] {
  return warmNights.map((day) =>
    day.date === date ? forecastDaySchema.parse({ ...day, temperature_min_c: lowC }) : day,
  );
}

function plantOutDays(cards: readonly (TaskCandidate & { readonly on: string })[]): string[] {
  return cards.filter((card) => card.family === 'transplant').map((card) => card.on);
}

await test('a tender plant is not planted out outdoors with a frost night in the next three', () => {
  const basil = plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED });
  const days = plantOutDays(released([basil], frostOn(SECOND_NIGHT)));
  assert.ok(days.length > 0);
  const frost = parseIsoDate(SECOND_NIGHT).getTime();
  for (const on of days) {
    const onDay = parseIsoDate(on);
    assert.ok(frost < onDay.getTime() || frost > addDays(onDay, 2).getTime(), on);
  }
});

await test('a cool night above the frost floor does not hold an outdoor plant-out', () => {
  const basil = plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED });
  const warm = plantOutDays(released([basil], warmNights));
  const cool = plantOutDays(released([basil], withLow(SECOND_NIGHT, 6)));
  assert.ok(warm.length > 0);
  assert.equal(cool[0], warm[0]);
});

await test('hardened plants waiting to go out are told to come in on a frost night', () => {
  const basil = plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED });
  const cards = released([basil], frostOn(FROST_NIGHT)).filter(
    (card) => card.family === 'frost.protect',
  );
  assert.ok(cards.length > 0);
  for (const card of cards) {
    assert.equal(card.template_id, 'frost.protect.bring_in');
    assert.equal(card.slot_values['plant_names'], 'basil');
  }
});

await test('a plant still being hardened is not asked to come in', () => {
  const basil = plantingOf('basil', {
    container_id: 'back-raised-bed',
    hardening_off_days_done: 3,
    last_hardened_off_on: calendarDay('2027-05-14'),
  });
  const cards = released([basil], frostOn(FROST_NIGHT)).filter(
    (card) => card.template_id === 'frost.protect.bring_in',
  );
  assert.deepEqual(cards, []);
});

await test('a hardy plant waiting to go out gets no frost card', () => {
  const kale = plantingOf('kale', { container_id: 'back-raised-bed', ...HARDENED });
  const cards = released([kale], frostOn(FROST_NIGHT)).filter(
    (card) => card.family === 'frost.protect',
  );
  assert.deepEqual(cards, []);
});

await test('a tender plant in an outdoor planter is told to come in, not to be covered', () => {
  const basil = plantingOf('basil', {
    container_id: 'grow-bags',
    current_stage_key: 'vegetative',
    raised_under_cover: false,
    hardening_off_days_done: 0,
    last_hardened_off_on: undefined,
  });
  const cards = released([basil], frostOn(FROST_NIGHT)).filter(
    (card) => card.family === 'frost.protect',
  );
  assert.ok(cards.length > 0);
  for (const card of cards) assert.equal(card.template_id, 'frost.protect.bring_in');
});

await test('plants carried in from two containers share one bring-in card a night', () => {
  const basil = plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED });
  const tomato = plantingOf('cherry-tomato', { container_id: 'grow-bags', ...HARDENED });
  const cards = released([basil, tomato], frostOn(FROST_NIGHT)).filter(
    (card) => card.template_id === 'frost.protect.bring_in',
  );
  const nights = cards.map((card) => card.on);
  assert.equal(new Set(nights).size, nights.length);
  assert.ok(cards.some((card) => String(card.slot_values['plant_names']).includes('basil')));
  assert.ok(cards.some((card) => String(card.slot_values['plant_names']).includes('tomato')));
});

const DAY_BEFORE_THE_FROST = calendarDay('2027-05-19');

function passBeforeTheFrost(
  plantings: readonly Planting[],
  openTasks: readonly Task[],
  days: readonly ForecastDay[] = frostOn(FROST_NIGHT),
  answered: ReadonlySet<string> = new Set(),
) {
  const space: GardenSpace = { ...garden, plantings: [...plantings] };
  const reading = readForecast({ ...recording, days: [...days] });
  return runDay({
    at: parseIsoDate(DAY_BEFORE_THE_FROST),
    today: DAY_BEFORE_THE_FROST,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: reading,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [...openTasks],
    recentlyReleased: [],
    answered,
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
}

function bringInTasksOf(plantings: readonly Planting[]): readonly Task[] {
  return passBeforeTheFrost(plantings, []).tasks.filter(
    (task) => task.template_id === 'frost.protect.bring_in',
  );
}

await test('three carried plants share one bring-in card that names all three', () => {
  const plants = [
    plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED }),
    plantingOf('aubergine', { container_id: 'grow-bags', ...HARDENED }),
    plantingOf('cucumber', { container_id: 'grow-bags', ...HARDENED }),
  ];
  const [card, ...others] = bringInTasksOf(plants);
  assert.ok(card);
  assert.deepEqual(others, []);
  for (const name of ['basil', 'eggplant', 'cucumber']) assert.ok(card.headline.includes(name));
  assert.ok(card.headline.length <= HEADLINE_MAX_CHARS);
});

await test('a bring-in card whose plant list would not fit the headline still covers them all', () => {
  const plants = [
    plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED }),
    plantingOf('cherry-tomato', { container_id: 'grow-bags', ...HARDENED }),
    plantingOf('chili', { container_id: 'grow-bags', ...HARDENED }),
  ];
  const [card, ...others] = bringInTasksOf(plants);
  assert.ok(card);
  assert.deepEqual(others, []);
  assert.ok(card.headline.length <= HEADLINE_MAX_CHARS);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), plants.map(({ id }) => id).sort());
});

await test("a plant carried in after that night's bring-in card opened is still named", () => {
  const basil = plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED });
  const tomato = plantingOf('cherry-tomato', { container_id: 'grow-bags', ...HARDENED });
  const { tasks: opened } = passBeforeTheFrost([basil], []);
  assert.ok(opened.some((task) => task.template_id === 'frost.protect.bring_in'));
  const named = passBeforeTheFrost([basil, tomato], opened)
    .released.filter((card) => card.template_id === 'frost.protect.bring_in')
    .flatMap(plantingIdsWateredBy);
  assert.ok(named.includes(tomato.id));
  assert.ok(!named.includes(basil.id));
});

await test('a bring-in card replaced when the frost firms up still names every plant', () => {
  const basil = plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED });
  const tomato = plantingOf('cherry-tomato', { container_id: 'grow-bags', ...HARDENED });
  const { tasks: opened } = passBeforeTheFrost([basil, tomato], [], elevatedFrostOn(FROST_NIGHT));
  const card = opened.find((task) => task.template_id === 'frost.protect.bring_in');
  assert.ok(card);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), [basil.id, tomato.id].sort());
  const named = passBeforeTheFrost([basil, tomato], opened)
    .released.filter((one) => one.template_id === 'frost.protect.bring_in')
    .flatMap(plantingIdsWateredBy);
  assert.deepEqual([...named].sort(), [basil.id, tomato.id].sort());
});

await test('a plant on an answered bring-in card is not named again when the frost firms up', () => {
  const basil = plantingOf('basil', { container_id: 'back-raised-bed', ...HARDENED });
  const tomato = plantingOf('cherry-tomato', { container_id: 'grow-bags', ...HARDENED });
  const { tasks: opened } = passBeforeTheFrost([basil], [], elevatedFrostOn(FROST_NIGHT));
  const answered = new Set(
    opened.filter((task) => task.template_id === 'frost.protect.bring_in').map((task) => task.id),
  );
  assert.equal(answered.size, 1);
  const named = passBeforeTheFrost([basil, tomato], opened, frostOn(FROST_NIGHT), answered)
    .released.filter((one) => one.template_id === 'frost.protect.bring_in')
    .flatMap(plantingIdsWateredBy);
  assert.ok(named.includes(tomato.id));
  assert.ok(!named.includes(basil.id));
});

await test('a tender plant in an outdoor bed is still covered', () => {
  const basil = plantingOf('basil', {
    container_id: 'back-raised-bed',
    current_stage_key: 'vegetative',
    raised_under_cover: false,
    hardening_off_days_done: 0,
    last_hardened_off_on: undefined,
  });
  const cards = released([basil], frostOn(FROST_NIGHT)).filter(
    (card) => card.family === 'frost.protect',
  );
  assert.ok(cards.length > 0);
  for (const card of cards) assert.equal(card.template_id, 'frost.protect.cover');
});
