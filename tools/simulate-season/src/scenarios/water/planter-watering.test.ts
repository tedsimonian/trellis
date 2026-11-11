import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  type CalendarDay,
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  formatIsoDate,
  addDays,
  parseIsoDate,
  readForecast,
  type Container,
  TASK_VOLUME_CAPS,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import {
  mixDepthCm,
  planterCadenceDays,
  plantingIdsWateredBy,
  runDay,
  type DayInput,
} from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason, type Resolution } from '../../simulate.js';

const FIRST = '2027-05-05';
const LAST = '2027-05-25';

const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(fixture);
const [bed] = fixture.containers;
const [tomato] = fixture.plantings;
assert.ok(bed && tomato);
const base: Planting = tomato;
const plain: Container = bed;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const { cell: climate } = await loadGuardedCell(fixture, calendarDay(FIRST));
const crops = indexCropsBySlug(await loadValidatedCrops());

function planter(id: string, depthCm: number): Container {
  return {
    ...plain,
    id,
    kind: 'container',
    type: 'pot',
    label: id,
    depth_cm: depthCm,
    volume_l: 20,
    length_cm: 30,
    width_cm: 30,
  };
}

function growing(id: string, containerId: string, stage: Planting['current_stage_key']) {
  return {
    ...base,
    id,
    container_id: containerId,
    status: 'active' as const,
    current_stage_key: stage,
    stage_entered_on: calendarDay('2027-05-01'),
  };
}

function wateringsIn(
  planters: Container[],
  stage: Planting['current_stage_key'] = 'fruiting',
  timeBudget: 'hour_plus' | null = 'hour_plus',
): readonly Resolution[] {
  const space: GardenSpace = {
    ...fixture,
    containers: planters,
    plantings: planters.map((one) => growing(`tomato-in-${one.id}`, one.id, stage)),
  };
  const result = simulateSeason({
    spaces: [space],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(fixture),
    timeBudget,
    behaviour: 'diligent',
    seed: 'trellis',
    from: calendarDay(FIRST),
    to: calendarDay(LAST),
  });
  return result.resolutions.filter((entry) => entry.family.startsWith('water.'));
}

await test('a 5 cm tray is watered more often than a 45 cm pot of the same crop and stage', () => {
  const tray = wateringsIn([planter('tray', 5)]);
  const pot = wateringsIn([planter('pot', 45)]);
  assert.ok(pot.length > 0);
  assert.ok(
    tray.length > pot.length,
    `${String(tray.length)} tray cards, ${String(pot.length)} pot cards`,
  );
});

await test('every planter is watered more often than a bed, and a shallower one more often still', () => {
  assert.equal(planterCadenceDays(6, 45), 5);
  assert.equal(planterCadenceDays(6, 30), 5);
  assert.equal(planterCadenceDays(6, null), 5);
  assert.equal(planterCadenceDays(6, 15), 3);
  assert.equal(planterCadenceDays(6, 5), 1);
  assert.equal(planterCadenceDays(3, 45), 2);
  assert.equal(planterCadenceDays(2, null), 1);
  assert.equal(planterCadenceDays(1, 45), 1);
});

await test('a depth the gardener did not give is read from the volume and footprint, or not at all', () => {
  assert.equal(mixDepthCm({ volume_l: 9, length_cm: 30, width_cm: 30 }), 10);
  assert.equal(mixDepthCm({ volume_l: 9 }), null);
  assert.equal(mixDepthCm({ depth_cm: 12, volume_l: 9 }), 12);
});

await test('every planter due is watered on one card, so the space cap still holds', () => {
  const trays = ['tray-one', 'tray-two', 'tray-three', 'tray-four'].map((id) => planter(id, 5));
  const watered = wateringsIn(trays, 'germinated', null);
  assert.ok(watered.length > 0);
  const perDay = new Map<string, number>();
  for (const entry of watered) {
    perDay.set(entry.releasedOn, (perDay.get(entry.releasedOn) ?? 0) + 1);
    assert.equal(plantingIdsWateredBy(entry.task).length, trays.length);
  }
  assert.ok([...perDay.values()].every((count) => count === 1));
  assert.ok(trays.length > TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
});

await test('beside a bed, every planter is watered more often than the bed', () => {
  const planters = [planter('pot-deep', 45), planter('pot-shallow', 15), planter('tray', 5)];
  const containers = [plain, ...planters];
  const watered = wateringsIn(containers, 'fruiting', null);
  const times = (container: Container): number =>
    watered.filter((entry) =>
      plantingIdsWateredBy(entry.task).includes(`tomato-in-${container.id}`),
    ).length;
  const bedTimes = times(plain);
  assert.ok(bedTimes > 0);
  for (const one of planters) {
    assert.ok(
      times(one) > bedTimes,
      `${one.id}: ${String(times(one))} waterings, bed: ${String(bedTimes)}`,
    );
  }
});

function dayInput(
  space: GardenSpace,
  date: CalendarDay,
  openTasks: DayInput['openTasks'],
): DayInput {
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  const reading = readForecast(recording);
  return {
    at: parseIsoDate(date),
    today: date,
    units: unitPreferencesFrom(fixture),
    space,
    crops,
    climate,
    forecast: { ...reading, days: reading.days.narrowedTo(date, last) },
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks,
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  };
}

function plantingsWateredBy(
  cards: readonly (Parameters<typeof plantingIdsWateredBy>[0] & { readonly template_id: string })[],
): string[] {
  return cards
    .filter((card) => card.template_id.startsWith('water.'))
    .flatMap((card) => plantingIdsWateredBy(card));
}

await test('a planter that falls due while another planter card is open is asked that day', () => {
  const trays = [planter('tray-one', 5), planter('tray-two', 5)];
  const [one, two] = trays.map((tray) => growing(`tomato-in-${tray.id}`, tray.id, 'germinated'));
  assert.ok(one && two);
  const first = calendarDay(FIRST);
  const second = calendarDay(formatIsoDate(addDays(parseIsoDate(FIRST), 1)));
  const spaceOn = (twoWateredOn: CalendarDay): GardenSpace => ({
    ...fixture,
    containers: trays,
    plantings: [one, { ...two, last_watered_on: twoWateredOn }],
  });

  const opened = runDay(dayInput(spaceOn(first), first, [])).tasks;
  assert.deepEqual(
    plantingsWateredBy(opened),
    [one.id],
  );

  const secondSpace = spaceOn(calendarDay('2027-05-03'));
  const next = runDay(dayInput(secondSpace, second, opened));
  assert.ok(plantingsWateredBy(next.released).includes(two.id));
  assert.ok(!plantingsWateredBy(next.released).includes(one.id));

  const again = runDay(dayInput(secondSpace, second, [...opened, ...next.tasks]));
  assert.deepEqual(plantingsWateredBy(again.released), []);
});

await test('seeds sown indoors for two planters are told about the seeds, not roots', () => {
  const pots = [planter('pot-one', 30), planter('pot-two', 30)];
  const space: GardenSpace = {
    ...fixture,
    containers: pots,
    plantings: pots.map((pot) => ({
      ...growing(`tomato-in-${pot.id}`, pot.id, 'sown'),
      raised_under_cover: true,
    })),
  };
  const watered = runDay(dayInput(space, calendarDay(FIRST), [])).released.filter(
    (candidate) => candidate.family === 'water.indoor',
  );
  assert.equal(watered.length, 1);
  const [card] = watered;
  assert.ok(card);
  assert.equal(plantingIdsWateredBy(card).length, pots.length);
  assert.equal(card.template_id, 'water.indoor.planters_before_shoots');
});
