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
  type GardenSpace,
  parseIsoDate,
  type Planting,
  weekdayName,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST = calendarDay('2027-06-10');
const LAST = calendarDay('2027-08-10');

const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
assert.ok(fixture);
const [lettuce] = fixture.plantings;
assert.ok(lettuce);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const { cell: climate } = await loadGuardedCell(fixture, FIRST);
const crops = indexCropsBySlug(await loadValidatedCrops());

function growing(
  cropSlug: string,
  stage: Planting['current_stage_key'],
  containerId = lettuce?.container_id ?? '',
): Planting {
  return {
    ...lettuce,
    id: `planting-${cropSlug}-${containerId}`,
    container_id: containerId,
    crop_slug: cropSlug,
    status: 'active',
    current_stage_key: stage,
    stage_entered_on: calendarDay('2027-05-25'),
  } as Planting;
}

function heatCardsFor(plantings: readonly Planting[]) {
  const space: GardenSpace = { ...fixture, plantings: [...plantings] };
  const result = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(fixture),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST,
    to: LAST,
  });
  return result.resolutions.filter((entry) => entry.family === 'heat.protect');
}

await test('two bolting crops in one bed share one heat card per spell', () => {
  const cards = heatCardsFor([growing('lettuce', 'vegetative'), growing('spinach', 'vegetative')]);
  const names = cards.map((entry) => String(entry.task.slot_values['plant_names']));
  assert.ok(names.some((one) => one.includes('lettuce') && one.includes('spinach')));
  const days = cards.map((entry) => String(entry.releasedOn));
  assert.equal(new Set(days).size, days.length, 'two heat cards were released on one day');
  const spinachAlone = heatCardsFor([growing('spinach', 'vegetative')]);
  assert.ok(
    cards.length <= spinachAlone.length,
    `${String(cards.length)} shared cards against ${String(spinachAlone.length)} for spinach alone`,
  );
});

await test('crops that answer heat differently still share one card', () => {
  const cards = heatCardsFor([growing('lettuce', 'vegetative'), growing('pea', 'flowering')]);
  assert.ok(cards.length > 0);
  for (const card of cards) {
    assert.equal(card.task.template_id, 'heat.protect.mixed');
  }
});

await test('a lone crop keeps its own heat card', () => {
  const cards = heatCardsFor([growing('spinach', 'vegetative')]);
  assert.ok(cards.length > 0);
  for (const card of cards) {
    assert.equal(card.task.template_id, 'heat.protect.bolt');
    assert.equal(card.task.slot_values['plant_name'], 'spinach');
  }
});

await test('the heat card body leads with the first hot day', () => {
  const onset = crops.get('spinach')?.heat?.day_max_temp_c.min;
  assert.ok(onset !== undefined);
  const hot = new Set(
    recording.days.filter((day) => day.temperature_max_c >= onset).map((day) => day.date),
  );
  const firstHotDayFrom = (releasedOn: string): string | undefined =>
    recording.days
      .map((day) => day.date)
      .find(
        (date) =>
          date >= releasedOn &&
          hot.has(date) &&
          hot.has(formatIsoDate(addDays(parseIsoDate(date), 1))),
      );
  const cards = heatCardsFor([growing('spinach', 'vegetative')]);
  assert.ok(cards.length > 0);
  for (const card of cards) {
    const firstHot = firstHotDayFrom(card.releasedOn);
    assert.ok(firstHot !== undefined, `no heat follows ${card.releasedOn}`);
    const expected = `Heat from ${weekdayName(parseIsoDate(firstHot))}: `;
    assert.ok(card.task.card_body.startsWith(expected), card.task.card_body);
  }
});
