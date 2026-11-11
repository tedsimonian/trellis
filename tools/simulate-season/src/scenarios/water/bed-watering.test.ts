import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  type CalendarDay,
  addDays,
  calendarDay,
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  HEADLINE_MAX_CHARS,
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
import { plantingIdsWateredBy, runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const TODAY = calendarDay('2027-07-06');
const TRAY_DAY = calendarDay('2027-05-06');

const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(fixture);
const [tomato] = fixture.plantings;
assert.ok(tomato);
const base: Planting = tomato;

function growing(
  id: string,
  cropSlug: string,
  stage: string,
  lastWateredOn?: string,
  enteredOn: CalendarDay = calendarDay('2027-07-01'),
): Planting {
  return {
    ...base,
    id,
    crop_slug: cropSlug,
    status: 'active',
    current_stage_key: stage as Planting['current_stage_key'],
    stage_entered_on: enteredOn,
    ...(lastWateredOn === undefined ? {} : { last_watered_on: calendarDay(lastWateredOn) }),
  };
}

async function waterDay(
  plantings: readonly Planting[],
  openTasks: readonly Task[] = [],
  today: CalendarDay = TODAY,
) {
  const space: GardenSpace = { ...fixture, plantings: [...plantings] };
  const { cell: climate } = await loadGuardedCell(space, today);
  const reading = readForecast(recording);
  const last = formatIsoDate(addDays(parseIsoDate(today), FORECAST_HORIZON_DAYS - 1));
  const day = runDay({
    at: parseIsoDate(today),
    today: today,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: { ...reading, days: reading.days.narrowedTo(today, last) },
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [...openTasks],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return day;
}

async function waterCards(plantings: readonly Planting[], today: CalendarDay = TODAY) {
  const day = await waterDay(plantings, [], today);
  return day.released.filter((one) => one.family.startsWith('water.'));
}

await test('a bed with two crops due is watered on one card that names both', async () => {
  const cards = await waterCards([
    growing('tomato', 'cherry-tomato', 'fruiting'),
    growing('kale', 'kale', 'vegetative'),
  ]);
  assert.equal(cards.length, 1);
  const [card] = cards;
  assert.ok(card);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), ['kale', 'tomato']);
  assert.match(String(card.slot_values['plant_names']), /tomato/i);
  assert.match(String(card.slot_values['plant_names']), /kale/i);
});

await test('a fruiting tomato sharing a bed keeps the steady-watering warning', async () => {
  const [card] = await waterCards([
    growing('tomato', 'cherry-tomato', 'fruiting'),
    growing('kale', 'kale', 'vegetative'),
  ]);
  assert.ok(card);
  assert.equal(card.template_id, 'water.outdoor.bed_mixed_keep_it_even');
  assert.match(String(card.slot_values['fault_names']), /blossom end rot/i);
});

await test('a mixed bed with no crop prone to uneven watering carries no warning', async () => {
  const [card] = await waterCards([
    growing('tomato', 'cherry-tomato', 'vegetative'),
    growing('kale', 'kale', 'vegetative'),
  ]);
  assert.ok(card);
  assert.equal(card.template_id, 'water.outdoor.bed_mixed');
  assert.equal(card.slot_values['fault_names'], undefined);
});

await test('too many crops to name in a headline are named by their bed', async () => {
  const [card] = await waterCards([
    growing('tomato', 'cherry-tomato', 'vegetative'),
    growing('chard', 'swiss-chard', 'vegetative'),
    growing('kale', 'kale', 'vegetative'),
    growing('bean', 'bush-bean', 'vegetative'),
  ]);
  assert.ok(card);
  assert.equal(plantingIdsWateredBy(card).length, 4);
  assert.equal(card.slot_values['plant_names'], card.slot_values['container_label']);
  assert.ok(`Water ${String(card.slot_values['plant_names'])}`.length <= HEADLINE_MAX_CHARS);
});

await test('the card is sized for the thirstiest crop', async () => {
  const [tomatoAlone] = await waterCards([growing('tomato', 'cherry-tomato', 'vegetative')]);
  const [kaleAlone] = await waterCards([growing('kale', 'kale', 'vegetative')]);
  const [mixed] = await waterCards([
    growing('tomato', 'cherry-tomato', 'vegetative'),
    growing('kale', 'kale', 'vegetative'),
  ]);
  assert.ok(tomatoAlone && kaleAlone && mixed);
  const sizes = [tomatoAlone, kaleAlone].map((one) => Number(one.slot_values['water_depth']));
  assert.ok(sizes[0] !== sizes[1]);
  assert.equal(Number(mixed.slot_values['water_depth']), Math.max(...sizes));
});

await test('the last watering counts across the whole bed', async () => {
  const cards = await waterCards([
    growing('tomato', 'cherry-tomato', 'fruiting', '2027-07-05'),
    growing('kale', 'kale', 'vegetative'),
  ]);
  assert.deepEqual(cards, []);
});

await test('only the crops that are due are named', async () => {
  const cards = await waterCards([
    growing('tomato', 'cherry-tomato', 'fruiting'),
    growing('kale', 'kale', 'vegetative', '2027-07-03'),
  ]);
  assert.equal(cards.length, 1);
  const [card] = cards;
  assert.ok(card);
  assert.deepEqual(plantingIdsWateredBy(card), ['tomato']);
  assert.notEqual(card.template_id, 'water.outdoor.bed_mixed');
});

await test('seedlings indoors for a mixed bed are watered in one tray card, not the bed', async () => {
  const cards = await waterCards(
    [
      {
        ...growing('tomato', 'cherry-tomato', 'seedling', undefined, TRAY_DAY),
        raised_under_cover: true,
      },
      {
        ...growing('pepper', 'sweet-pepper', 'seedling', undefined, TRAY_DAY),
        raised_under_cover: true,
      },
    ],
    TRAY_DAY,
  );
  assert.equal(cards.length, 1);
  const [card] = cards;
  assert.ok(card);
  assert.equal(card.template_id, 'water.indoor.trays');
  assert.equal(card.slot_values['container_label'], undefined);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), ['pepper', 'tomato']);
});

await test('a tray added after another tray card opened that day gets its own card', async () => {
  const tomatoTray = {
    ...growing('tomato', 'cherry-tomato', 'seedling', undefined, TRAY_DAY),
    raised_under_cover: true,
  };
  const pepperTray = {
    ...growing('pepper', 'sweet-pepper', 'seedling', undefined, TRAY_DAY),
    raised_under_cover: true,
  };
  const { tasks: opened } = await waterDay([tomatoTray], [], TRAY_DAY);
  assert.deepEqual(
    opened.filter((task) => task.template_id.startsWith('water.')).flatMap(plantingIdsWateredBy),
    ['tomato'],
  );

  const next = await waterDay([tomatoTray, pepperTray], opened, TRAY_DAY);
  const watered = next.released
    .filter((card) => card.family.startsWith('water.'))
    .flatMap(plantingIdsWateredBy);
  assert.ok(watered.includes('pepper'));
  assert.ok(!watered.includes('tomato'));
});

await test('seed trays watered together are told about the seeds, not roots', async () => {
  const cards = await waterCards(
    [
      {
        ...growing('tomato', 'cherry-tomato', 'sown', undefined, TRAY_DAY),
        raised_under_cover: true,
      },
      {
        ...growing('pepper', 'sweet-pepper', 'sown', undefined, TRAY_DAY),
        raised_under_cover: true,
      },
    ],
    TRAY_DAY,
  );
  assert.equal(cards.length, 1);
  const [card] = cards;
  assert.ok(card);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), ['pepper', 'tomato']);
  assert.equal(card.template_id, 'water.indoor.trays_before_shoots');
});

await test('a flower bed led by cosmos still gets its water card', async () => {
  const cards = await waterCards([
    growing('cosmos', 'cosmos', 'flowering'),
    growing('zinnia', 'zinnia', 'flowering'),
    growing('marigold', 'marigold', 'flowering'),
  ]);
  assert.equal(cards.length, 1);
  const [card] = cards;
  assert.ok(card);
  assert.equal(card.planting_id, 'cosmos');
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), ['cosmos', 'marigold', 'zinnia']);
});

await test('parsley leading a bed beside heading cabbage still gets its water card', async () => {
  const cards = await waterCards([
    growing('parsley', 'parsley', 'harvest'),
    growing('cabbage', 'cabbage', 'harvest'),
  ]);
  assert.equal(cards.length, 1);
  const [card] = cards;
  assert.ok(card);
  assert.equal(card.planting_id, 'parsley');
  assert.match(String(card.slot_values['fault_names']), /head splitting/i);
});
