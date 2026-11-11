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
  parseIsoDate,
  positiveInt,
  readForecast,
  type Container,
  type GardenSpace,
  type Planting,
  type StageKey,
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

const FIRST_DAY = calendarDay('2027-03-01');

const [alone] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(alone);
const [firstContainer] = alone.containers;
const [firstPlanting] = alone.plantings;
assert.ok(firstContainer && firstPlanting);
const bed: Container = firstContainer;
const tomato: Planting = firstPlanting;
const recording = readForecast(
  forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  ),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(alone, FIRST_DAY);
const units = unitPreferencesFrom(alone);

function pots(quantity: number): Container {
  return {
    ...bed,
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 30,
    volume_l: 20,
    quantity: positiveInt(quantity),
  };
}

function spaceWith(
  container: Container,
  stage: StageKey,
  seedlings: number,
  raisedUnderCover: boolean,
): GardenSpace {
  const planting: Planting = {
    ...tomato,
    container_id: container.id,
    quantity: positiveInt(seedlings),
    source: 'seedling',
    status: 'active',
    current_stage_key: stage,
    stage_entered_on: FIRST_DAY,
    started_on: FIRST_DAY,
    raised_under_cover: raisedUnderCover,
  };
  return { ...alone, containers: [container], plantings: [planting] };
}

function raisedFromSeed(space: GardenSpace): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.map((planting) => ({ ...planting, source: 'seed' })),
  };
}

function underGlass(space: GardenSpace): GardenSpace {
  return { ...space, exposure: 'greenhouse' };
}

function cardsOver(space: GardenSpace, from: string, length: number): readonly Task[] {
  const cards: Task[] = [];
  for (let offset = 0; offset < length; offset += 1) {
    const today = calendarDay(formatIsoDate(addDays(parseIsoDate(from), offset)));
    const outcome = runDay({
      at: parseIsoDate(today),
      today,
      units,
      space,
      crops,
      climate,
      forecast: recording,
      forecastReach: 'reaches_today',
      minutesAWeek: null,
      openTasks: [],
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedThisWeek: 0,
    });
    cards.push(...outcome.tasks);
  }
  return cards;
}

function textOf(task: Task): string {
  return [task.headline, task.card_body, task.instructions].join('\n');
}

function cardFor(cards: readonly Task[], prefix: string): Task {
  const found = cards.find((task) => task.template_id.startsWith(prefix));
  assert.ok(found, `no ${prefix} card was made`);
  return found;
}

void test('a staked plant in a planter is set in the planter, not pushed into the ground', () => {
  const card = cardFor(
    cardsOver(spaceWith(pots(1), 'vegetative', 1, false), '2027-07-10', 1),
    'support.',
  );
  assert.match(card.card_body, /^Set the stake in your pot /);
  assert.doesNotMatch(textOf(card), /ground|Push/);
});

void test('one plant in one planter is not "in each"', () => {
  const cards = cardsOver(underGlass(spaceWith(pots(1), 'seedling', 1, true)), FIRST_DAY, 120);
  const transplant = cardFor(cards, 'transplant.');
  assert.match(transplant.card_body, /^Put 1 plant in your pot, as deep as it was growing before/);
  assert.doesNotMatch(textOf(transplant), /in each/);
});

void test('several planters are named once', () => {
  const cards = cardsOver(underGlass(spaceWith(pots(3), 'seedling', 3, true)), FIRST_DAY, 120);
  const transplant = cardFor(cards, 'transplant.');
  assert.match(transplant.card_body, /^Put 1 plant in each of 3 pots, /);
});

void test('one plant potted on is moved to a pot, not pots', () => {
  const [card] = cardsOver(
    raisedFromSeed(spaceWith(pots(1), 'seedling', 1, true)),
    FIRST_DAY,
    1,
  ).filter((task) => task.template_id.startsWith('pot_on.'));
  assert.ok(card);
  assert.equal(card.headline, 'Move the cherry tomato to a bigger pot');
  const several = cardsOver(
    raisedFromSeed(spaceWith(pots(3), 'seedling', 3, true)),
    FIRST_DAY,
    1,
  ).find((task) => task.template_id.startsWith('pot_on.'));
  assert.equal(several?.headline, 'Move the cherry tomato to bigger pots');
});

void test('a dry-spell watering gives no rain figure', () => {
  const watering = cardsOver(spaceWith(pots(1), 'vegetative', 1, false), '2027-06-01', 90).filter(
    (task) => task.template_id.startsWith('water.outdoor.'),
  );
  assert.ok(watering.length > 0);
  for (const task of watering) assert.doesNotMatch(textOf(task), /Only .* of rain/);
  assert.ok(watering.some((task) => task.instructions.includes("There isn't enough rain")));
});

void test('a greenhouse watering card says only how to water', () => {
  const greenhouse: GardenSpace = {
    ...spaceWith(bed, 'fruiting', 1, false),
    exposure: 'greenhouse',
  };
  const card = cardFor(cardsOver(greenhouse, '2027-06-01', 10), 'water.greenhouse');
  assert.doesNotMatch(card.card_body, /Rain/);
});

void test('one plant hardened off is it, not them', () => {
  const hardening = cardsOver(spaceWith(pots(1), 'seedling', 1, true), FIRST_DAY, 120).filter(
    (task) => task.template_id.startsWith('harden_off.'),
  );
  assert.ok(hardening.length > 0);
  for (const task of hardening) {
    assert.doesNotMatch(textOf(task), /\bthem\b|\bthey\b|the plants/i);
  }
});
