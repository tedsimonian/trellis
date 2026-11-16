import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  type Planting,
  parseIsoDate,
  plantingSchema,
  readForecast,
  type TaskCandidate,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { plantingIdsWateredBy, replaySeason } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');

const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(account);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);

const warmDays = recording.days.map((day) =>
  forecastDaySchema.parse({
    ...day,
    temperature_min_c: 15,
    temperature_max_c: 24,
    frost_probability: 0,
    frost_band: 'none',
  }),
);

const BOUGHT_ON = '2027-03-01';

function boughtPlanting(id: string, slug: string, change: object = {}): Planting {
  return plantingSchema.parse({
    id,
    container_id: 'back-raised-bed',
    crop_slug: slug,
    quantity: 2,
    source: 'seedling',
    status: 'planned',
    current_stage_key: 'seedling',
    stage_entered_on: BOUGHT_ON,
    ...change,
  });
}

function haveBought(id: string, slug: string): Planting {
  return boughtPlanting(id, slug, {
    status: 'active',
    started_on: BOUGHT_ON,
    raised_under_cover: true,
  });
}

function released(
  plantings: readonly Planting[],
  from = FIRST_DAY,
): readonly (TaskCandidate & { readonly on: string })[] {
  const space: GardenSpace = { ...account, plantings: [...plantings] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: warmDays }),
    from,
  });
  return season.days.flatMap((day) =>
    day.released.map((candidate) => ({ ...candidate, on: day.date })),
  );
}

function cardsOf(cards: readonly (TaskCandidate & { readonly on: string })[], family: string) {
  return cards.filter((card) => card.family === family);
}

await test('bought plants whose runs would start within a week are bought on one day', () => {
  const buys = cardsOf(
    released([
      boughtPlanting('cabbage', 'cabbage'),
      boughtPlanting('cauliflower', 'cauliflower'),
      boughtPlanting('tomato', 'cherry-tomato'),
    ]),
    'acquire',
  ).filter((card) => card.template_id === 'acquire.plant');
  const dayOf = (name: string) => buys.find((card) => card.slot_values['plant_name'] === name)?.on;
  assert.ok(dayOf('cabbage'));
  assert.equal(dayOf('cabbage'), dayOf('cauliflower'));
  assert.notEqual(dayOf('cabbage'), dayOf('cherry tomato'));
});

await test('bought plants that start together harden off on one card, and a crop starting later keeps its own', () => {
  const plantings = [
    haveBought('cabbage', 'cabbage'),
    haveBought('cauliflower', 'cauliflower'),
    haveBought('tomato', 'cherry-tomato'),
  ];
  const cards = cardsOf(released(plantings), 'harden_off');
  const firstDay = cards[0]?.on;
  assert.ok(firstDay);
  const together = cards.filter((card) => card.on === firstDay);
  const [only, ...rest] = together;
  assert.ok(only);
  assert.equal(rest.length, 0);
  assert.deepEqual([...plantingIdsWateredBy(only)].sort(), ['cabbage', 'cauliflower']);
  const tomatoDay = cards.find((card) => plantingIdsWateredBy(card).includes('tomato'))?.on;
  assert.ok(tomatoDay);
  assert.ok(tomatoDay > firstDay);
});

await test('a shared card keeps the planting-out date when the crops plant out on the same day', () => {
  const [first] = cardsOf(
    released([haveBought('tomato', 'cherry-tomato'), haveBought('squash', 'squash')]),
    'harden_off',
  );
  assert.ok(first);
  assert.deepEqual([...plantingIdsWateredBy(first)].sort(), ['squash', 'tomato']);
  assert.equal(first.template_id, 'harden_off.first_day_bed');
  assert.ok(first.slot_values['planting_out_date']);
});

await test('a bought plant already in the ground does not move another crop start', () => {
  const inTheGround = boughtPlanting('cabbage', 'cabbage', {
    status: 'active',
    started_on: BOUGHT_ON,
    raised_under_cover: false,
    current_stage_key: 'vegetative',
  });
  const [first] = cardsOf(
    released([inTheGround, haveBought('cauliflower', 'cauliflower')]),
    'harden_off',
  );
  assert.ok(first);
  assert.deepEqual([...plantingIdsWateredBy(first)], ['cauliflower']);
  const alone = cardsOf(released([haveBought('cauliflower', 'cauliflower')]), 'harden_off')[0];
  assert.equal(first.on, alone?.on);
});

function firstHardeningCard(plantings: readonly Planting[], id: string) {
  return cardsOf(released(plantings), 'harden_off').find((card) =>
    plantingIdsWateredBy(card).includes(id),
  );
}

function firstHardeningDay(plantings: readonly Planting[], id: string): string | undefined {
  return firstHardeningCard(plantings, id)?.on;
}

await test('a crop whose run would open earlier waits for the later crop and plants out with it', () => {
  const tomatoAlone = firstHardeningCard([haveBought('tomato', 'cherry-tomato')], 'tomato');
  const basilAlone = firstHardeningCard([haveBought('basil', 'basil')], 'basil');
  assert.ok(tomatoAlone && basilAlone);
  assert.ok(basilAlone.on < tomatoAlone.on);
  const shared = firstHardeningCard(
    [haveBought('tomato', 'cherry-tomato'), haveBought('basil', 'basil')],
    'tomato',
  );
  assert.ok(shared);
  assert.deepEqual([...plantingIdsWateredBy(shared)].sort(), ['basil', 'tomato']);
  assert.equal(shared.on, tomatoAlone.on);
  assert.equal(
    shared.slot_values['planting_out_date'],
    tomatoAlone.slot_values['planting_out_date'],
  );
});

await test('a run already under way does not move a newly bought crop start', () => {
  const basilAlone = firstHardeningDay([haveBought('basil', 'basil')], 'basil');
  const underWay = boughtPlanting('tomato', 'cherry-tomato', {
    status: 'active',
    started_on: BOUGHT_ON,
    raised_under_cover: true,
    hardening_off_days_done: 1,
    last_hardened_off_on: BOUGHT_ON,
  });
  assert.equal(firstHardeningDay([underWay, haveBought('basil', 'basil')], 'basil'), basilAlone);
});

await test('bought crops due this week while a run is under way start together on the later own day, never earlier', () => {
  const basilAlone = firstHardeningDay([haveBought('basil', 'basil')], 'basil');
  const tomatoAlone = firstHardeningDay([haveBought('tomato', 'cherry-tomato')], 'tomato');
  assert.ok(basilAlone && tomatoAlone);
  const dayBeforeBasil = calendarDay(
    addDays(parseIsoDate(basilAlone), -1).toISOString().slice(0, 10),
  );
  const underWay = boughtPlanting('squash', 'squash', {
    status: 'active',
    started_on: BOUGHT_ON,
    raised_under_cover: true,
    hardening_off_days_done: 1,
    last_hardened_off_on: dayBeforeBasil,
  });
  const basilCard = cardsOf(
    released(
      [underWay, haveBought('basil', 'basil'), haveBought('tomato', 'cherry-tomato')],
      dayBeforeBasil,
    ),
    'harden_off',
  ).find((card) => plantingIdsWateredBy(card).includes('basil'));
  assert.ok(basilCard);
  assert.equal(basilCard.on, tomatoAlone);
  assert.deepEqual([...plantingIdsWateredBy(basilCard)].sort(), ['basil', 'tomato']);
});
