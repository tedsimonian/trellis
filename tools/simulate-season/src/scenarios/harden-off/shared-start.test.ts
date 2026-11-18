import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  forecastDaySchema,
  type GardenSpace,
  type Planting,
  plantingSchema,
  readForecast,
} from '@trellis/domain';
import { loadSpaceFile } from '@trellis/garden-loader';
import { plantingIdsWateredBy, replaySeason } from '@trellis/task-engine';

import {
  type DatedRelease,
  datedReleases,
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const FIRST_DAY = calendarDay('2027-03-01');

const account = await loadSpaceFile('fixtures/minneapolis-raised-bed.yaml');
const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const crops = await loadCropIndex();
const climate = await loadClimate(account, FIRST_DAY);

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

function released(plantings: readonly Planting[]): readonly DatedRelease[] {
  const space: GardenSpace = { ...account, plantings: [...plantings] };
  return datedReleases(
    replaySeason({
      spaces: [space],
      crops,
      climate,
      forecast: readForecast({ ...recording, days: warmDays }),
      from: FIRST_DAY,
    }),
  );
}

function cardsOf(cards: readonly DatedRelease[], family: string) {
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

await test('bought crops planting out two days apart share one run while their run lengths change', () => {
  const basilCard = firstHardeningCard(
    [
      haveBought('calendula', 'calendula'),
      haveBought('basil', 'basil'),
      haveBought('pepper', 'sweet-pepper'),
      haveBought('tomato', 'cherry-tomato'),
    ],
    'basil',
  );
  assert.ok(basilCard);
  const onIt = plantingIdsWateredBy(basilCard);
  assert.ok(onIt.includes('pepper') && onIt.includes('tomato'));
  const ownDays = [
    firstHardeningDay([haveBought('basil', 'basil')], 'basil'),
    firstHardeningDay([haveBought('pepper', 'sweet-pepper')], 'pepper'),
    firstHardeningDay([haveBought('tomato', 'cherry-tomato')], 'tomato'),
  ];
  assert.ok(ownDays.every((day) => day !== undefined));
  assert.equal(basilCard.on, [...ownDays].sort().at(-1));
});
