import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  type ForecastDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  positiveInt,
  type Planting,
  readForecast,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { type ReplayedSeason, replaySeason } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-05-15');
const FROST_NIGHT = '2027-05-20';

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
const [house] = await loadSpaceFiles(['fixtures/minneapolis-greenhouse.yaml']);
assert.ok(bed);
assert.ok(house.greenhouse);
const unheatedHouse: GardenSpace = {
  ...house,
  greenhouse: { ...house.greenhouse, heating: 'none', heater_set_point_c: undefined },
};
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, calendarDay('2027-03-01'));

function nightWithLow(lowC: number): ForecastDay[] {
  return recording.days.map((day) =>
    forecastDaySchema.parse({
      ...day,
      temperature_min_c: day.date === FROST_NIGHT ? lowC : 15,
      frost_probability: day.date === FROST_NIGHT ? 1 : 0,
      frost_band: day.date === FROST_NIGHT ? 'high' : 'none',
      frost_probability_resolution: 'ensemble',
    }),
  );
}

function plantingOf(space: GardenSpace, slug: string, change: Partial<Planting>): Planting {
  const [first] = space.plantings;
  assert.ok(first);
  return {
    ...first,
    id: `planting-${slug}`,
    crop_slug: slug,
    quantity: positiveInt(3),
    source: 'seed',
    status: 'active',
    current_stage_key: 'vegetative',
    stage_entered_on: calendarDay('2027-05-01'),
    started_on: calendarDay('2027-03-15'),
    last_watered_on: undefined,
    raised_under_cover: false,
    hardening_off_days_done: 0,
    last_hardened_off_on: undefined,
    ...change,
  };
}

function seasonOf(
  space: GardenSpace,
  planting: Planting,
  lowC: number,
  said: { readonly answered: readonly string[]; readonly notYet: readonly string[] } = {
    answered: [],
    notYet: [],
  },
): ReplayedSeason {
  return replaySeason({
    spaces: [{ ...space, plantings: [planting] }],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: nightWithLow(lowC) }),
    from: FIRST_DAY,
    ...said,
  });
}

function frostCards(space: GardenSpace, planting: Planting, lowC: number): number {
  return seasonOf(space, planting, lowC)
    .days.flatMap((day) => day.released)
    .filter((card) => card.family === 'frost.protect').length;
}

function standingFrostCards(season: ReplayedSeason): number {
  const withdrawn = new Set(season.withdrawn);
  return season.days
    .flatMap((day) => day.released)
    .filter((card) => card.family === 'frost.protect' && !withdrawn.has(card.id)).length;
}

function sproutingQuestionIn(season: ReplayedSeason): string {
  const question = season.days
    .flatMap((day) => day.released)
    .find((card) => card.template_id === 'observe.confirm.germinated');
  assert.ok(question);
  return question.id;
}

const BED_ID = 'back-raised-bed';
const PLANTER_ID = 'grow-bags';
const BENCH_ID = 'greenhouse-bench';

function benchSeedling(): Planting {
  return plantingOf(unheatedHouse, 'basil', {
    container_id: BENCH_ID,
    current_stage_key: 'seedling',
    raised_under_cover: true,
  });
}

await test('a seedling still in the house gets no frost card on a hard freeze', () => {
  assert.equal(frostCards(unheatedHouse, benchSeedling(), -8), 0);
});

await test('a tender plant growing in an unheated greenhouse still gets a frost card', () => {
  const basil = plantingOf(unheatedHouse, 'basil', { container_id: BENCH_ID });
  assert.ok(frostCards(unheatedHouse, basil, -1) > 0);
});

function sownBeans(sownOn: string): Planting {
  return plantingOf(bed, 'bush-bean', {
    container_id: BED_ID,
    current_stage_key: 'sown',
    stage_entered_on: calendarDay(sownOn),
  });
}

await test('seed still under the soil gets no frost card', () => {
  assert.equal(frostCards(bed, sownBeans('2027-05-17'), -3), 0);
});

await test('seed sown past its fastest sprouting time gets a frost card', () => {
  assert.ok(frostCards(bed, sownBeans('2027-05-12'), -3) > 0);
});

await test('seed the gardener has just said is not up yet gets no frost card', () => {
  const beans = sownBeans('2027-05-12');
  const unanswered = seasonOf(bed, beans, -3);
  assert.ok(standingFrostCards(unanswered) > 0);
  const question = sproutingQuestionIn(unanswered);
  const notUpYet = seasonOf(bed, beans, -3, { answered: [question], notYet: [question] });
  assert.equal(standingFrostCards(notUpYet), 0);
});

await test('seed the gardener has said is up gets a frost card before its stage catches up', () => {
  const beans = sownBeans('2027-05-12');
  const question = sproutingQuestionIn(seasonOf(bed, beans, -3));
  const seen = seasonOf(bed, beans, -3, { answered: [question], notYet: [] });
  assert.ok(standingFrostCards(seen) > 0);
});

await test('seed sown long enough ago to be up gets a frost card', () => {
  assert.ok(frostCards(bed, sownBeans('2027-05-01'), -3) > 0);
});

await test('a half-hardy plant gets a frost card only when the low reaches its killing low', () => {
  const lettuce = plantingOf(bed, 'lettuce', {
    container_id: BED_ID,
    current_stage_key: 'seedling',
  });
  assert.equal(frostCards(bed, lettuce, -0.1), 0);
  assert.ok(frostCards(bed, lettuce, -2) > 0);
});

function bringInCards(space: GardenSpace, planting: Planting, lowC: number): number {
  return seasonOf(space, planting, lowC)
    .days.flatMap((day) => day.released)
    .filter((card) => card.template_id === 'frost.protect.bring_in').length;
}

await test('a half-hardy plant in a planter is asked in only when the low reaches its killing low', () => {
  const lettuce = plantingOf(bed, 'lettuce', {
    container_id: PLANTER_ID,
    current_stage_key: 'seedling',
  });
  assert.equal(frostCards(bed, lettuce, -0.1), 0);
  assert.ok(bringInCards(bed, lettuce, -2) > 0);
});

await test('a tender plant gets a frost card on a light frost', () => {
  const basil = plantingOf(bed, 'basil', { container_id: BED_ID });
  assert.ok(frostCards(bed, basil, -1) > 0);
});
