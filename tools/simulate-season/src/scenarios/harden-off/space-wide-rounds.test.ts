import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  defaultUnitPreferences,
  type ForecastDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  lastUsableDate,
  type Planting,
  plantingSchema,
  readForecast,
  type TaskCandidate,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { plantingIdsWateredBy, replaySeason, synthesise } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-05-15');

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
    temperature_max_c: 24,
    frost_probability: 0,
    frost_band: 'none',
  }),
);

function plantingIn(id: string, containerId: string, slug: string, change: object): Planting {
  return plantingSchema.parse({
    id,
    container_id: containerId,
    crop_slug: slug,
    quantity: 3,
    source: 'seed',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-05-01',
    started_on: '2027-03-15',
    raised_under_cover: true,
    ...change,
  });
}

function released(
  plantings: readonly Planting[],
  days: readonly ForecastDay[],
  from = FIRST_DAY,
): readonly (TaskCandidate & { readonly on: string })[] {
  const space: GardenSpace = { ...garden, plantings: [...plantings] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: [...days] }),
    from,
  });
  return season.days.flatMap((day) =>
    day.released.map((candidate) => ({ ...candidate, on: day.date })),
  );
}

const MIDWAY = { hardening_off_days_done: 5, last_hardened_off_on: '2027-05-14' };

const BEFORE_THE_GAP_IS_ASKED_ABOUT = '2027-05-19';

await test('two crops on the same hardening day share one card for the space', () => {
  const cards = released(
    [
      plantingIn('basil', 'back-raised-bed', 'basil', MIDWAY),
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', MIDWAY),
    ],
    warmNights,
  ).filter((card) => card.family === 'harden_off' && card.on < BEFORE_THE_GAP_IS_ASKED_ABOUT);
  const days = new Set(cards.map((card) => card.on));
  assert.ok(days.size > 0);
  assert.equal(cards.length, days.size);
  const [first] = cards;
  assert.ok(first);
  assert.deepEqual([...plantingIdsWateredBy(first)].sort(), ['basil', 'tomato']);
  assert.equal(first.slot_values['hardening_names'], 'basil and cherry tomato');
});

await test('a shared hardening card too long to name in its headline names its crops in the instructions', () => {
  const cards = released(
    [
      plantingIn('basil', 'back-raised-bed', 'basil', MIDWAY),
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', MIDWAY),
      plantingIn('cucumber', 'grow-bags', 'cucumber', MIDWAY),
    ],
    warmNights,
  ).filter((card) => card.family === 'harden_off');
  const [first] = cards;
  assert.ok(first);
  assert.equal(first.slot_values['hardening_names'], 'basil and 2 more');
  const task = synthesise(first, new Date(`${first.on}T08:00:00Z`), {
    units: defaultUnitPreferences('US'),
    dateOrder: 'month_first',
  });
  assert.match(task.headline, /the basil and 2 more/);
  assert.equal(
    task.instructions.split('\n')[0],
    'These plants: basil, cherry tomato and cucumber.',
  );
  assert.doesNotMatch(task.card_body, /These plants/);
});

const LAST_NIGHTS = { hardening_off_days_done: 12, last_hardened_off_on: '2027-05-14' };

await test('a shared hardening card names up to four crops in its body, then how many more', () => {
  const cards = released(
    [
      plantingIn('basil', 'back-raised-bed', 'basil', LAST_NIGHTS),
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', LAST_NIGHTS),
      plantingIn('cucumber', 'grow-bags', 'cucumber', LAST_NIGHTS),
      plantingIn('pepper', 'grow-bags', 'sweet-pepper', LAST_NIGHTS),
      plantingIn('marigold', 'back-raised-bed', 'marigold', LAST_NIGHTS),
    ],
    warmNights,
  ).filter((card) => card.family === 'harden_off');
  const overnight = cards.find((card) => card.template_id.startsWith('harden_off.overnight'));
  assert.ok(overnight);
  const task = synthesise(overnight, new Date(`${overnight.on}T08:00:00Z`), {
    units: defaultUnitPreferences('US'),
    dateOrder: 'month_first',
  });
  assert.match(task.card_body, /^Leave the ([a-z ]+, ){3}[a-z ]+ and 1 more outside tonight\./);
});

await test('a hardening card saved before its body had its own names still shows', () => {
  const overnight = released(
    [
      plantingIn('basil', 'back-raised-bed', 'basil', LAST_NIGHTS),
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', LAST_NIGHTS),
    ],
    warmNights,
  ).find((card) => card.template_id.startsWith('harden_off.overnight'));
  assert.ok(overnight);
  const stored = Object.fromEntries(
    Object.entries(overnight.slot_values).filter(([name]) => name !== 'hardening_names_body'),
  );
  const task = synthesise(
    { ...overnight, slot_values: stored },
    new Date(`${overnight.on}T08:00:00Z`),
    { units: defaultUnitPreferences('US'), dateOrder: 'month_first' },
  );
  assert.match(task.card_body, /^Leave the basil and cherry tomato outside tonight\./);
});

await test('a shared hardening card for two crops names both once, however long the names', () => {
  const [first] = released(
    [
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', MIDWAY),
      plantingIn('cucumber', 'grow-bags', 'cucumber', MIDWAY),
    ],
    warmNights,
  ).filter((card) => card.family === 'harden_off');
  assert.ok(first);
  assert.equal(first.slot_values['hardening_names'], 'cherry tomato and cucumber');
  const task = synthesise(first, new Date(`${first.on}T08:00:00Z`), {
    units: defaultUnitPreferences('US'),
    dateOrder: 'month_first',
  });
  assert.match(task.headline, /the cherry tomato and cucumber/);
  assert.doesNotMatch(task.instructions, /These plants/);
});

await test('crops on different hardening days keep their own cards', () => {
  const cards = released(
    [
      plantingIn('basil', 'back-raised-bed', 'basil', { ...MIDWAY, hardening_off_days_done: 3 }),
      plantingIn('aubergine', 'grow-bags', 'aubergine', MIDWAY),
    ],
    warmNights,
  ).filter((card) => card.family === 'harden_off');
  const firstDay = cards[0]?.on;
  assert.ok(firstDay);
  assert.equal(cards.filter((card) => card.on === firstDay).length, 2);
});

const FROST_NIGHT = '2027-10-24';

function frostedOn(date: string): ForecastDay[] {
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

await test('the last picking before a frost is one card for every container', () => {
  const growing = { current_stage_key: 'fruiting', raised_under_cover: false };
  const cards = released(
    [
      plantingIn('tomato-one', 'back-raised-bed', 'cherry-tomato', growing),
      plantingIn('tomato-two', 'grow-bags', 'cherry-tomato', growing),
      plantingIn('basil', 'grow-bags', 'basil', { ...growing, current_stage_key: 'vegetative' }),
    ],
    frostedOn(FROST_NIGHT),
    calendarDay('2027-10-20'),
  ).filter((card) => card.template_id === 'frost.protect.last_picking');
  const days = new Set(cards.map((card) => card.on));
  assert.ok(days.size > 0);
  assert.equal(cards.length, days.size);
  for (const card of cards) {
    assert.equal(lastUsableDate(card), FROST_NIGHT);
    assert.equal(card.slot_values['container_label'], 'your garden');
  }
});

await test('a shared hardening card gives each crop its own planting-out date', () => {
  const plantings = [
    plantingIn('basil', 'back-raised-bed', 'basil', MIDWAY),
    plantingIn('aubergine', 'grow-bags', 'aubergine', MIDWAY),
  ];
  const aloneOn = (planting: Planting) =>
    new Map(
      released([planting], warmNights)
        .filter((card) => card.family === 'harden_off' && card.on < BEFORE_THE_GAP_IS_ASKED_ABOUT)
        .map((card) => [card.on, card.slot_values['planting_out_date']]),
    );
  const alone = new Map(plantings.map((planting) => [planting.id, aloneOn(planting)]));
  const together = released(plantings, warmNights).filter(
    (card) => card.family === 'harden_off' && card.on < BEFORE_THE_GAP_IS_ASKED_ABOUT,
  );
  assert.ok(together.length > 0);
  for (const card of together) {
    for (const id of plantingIdsWateredBy(card)) {
      assert.equal(card.slot_values['planting_out_date'], alone.get(id)?.get(card.on));
    }
  }
});
