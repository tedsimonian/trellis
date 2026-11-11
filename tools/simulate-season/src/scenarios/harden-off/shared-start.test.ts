import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  type Planting,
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
): readonly (TaskCandidate & { readonly on: string })[] {
  const space: GardenSpace = { ...account!, plantings: [...plantings] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: warmDays }),
    from: FIRST_DAY,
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
  assert.equal(together.length, 1);
  assert.deepEqual([...plantingIdsWateredBy(together[0]!)].sort(), ['cabbage', 'cauliflower']);
  const tomatoDay = cards.find((card) => plantingIdsWateredBy(card).includes('tomato'))?.on;
  assert.ok(tomatoDay);
  assert.ok(tomatoDay > firstDay);
});
