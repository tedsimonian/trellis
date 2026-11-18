import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  defaultUnitPreferences,
  formatIsoDate,
  parseIsoDate,
  positiveInt,
  readForecast,
  type Container,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { loadSpaceFile } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const bed = await loadSpaceFile('fixtures/minneapolis-succession-bed.yaml');
const [firstContainer] = bed.containers;
const [firstPlanting] = bed.plantings;
assert.ok(firstContainer && firstPlanting);
const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const forecast = readForecast({ ...recording, days: [] });
const crops = await loadCropIndex();
const climate = await loadClimate(bed, calendarDay('2027-03-01'));
const units = defaultUnitPreferences(bed.location.country);

function beansIn(container: Container, batches: number, quantity: number): GardenSpace {
  assert.ok(firstPlanting);
  const plantings: Planting[] = Array.from({ length: batches }, (_, index) => ({
    ...firstPlanting,
    id: `beans-${String(index)}`,
    container_id: container.id,
    crop_slug: 'bush-bean',
    cultivar: undefined,
    quantity: positiveInt(quantity),
    current_stage_key: 'vegetative',
    stage_entered_on: calendarDay('2027-06-05'),
    started_on: calendarDay(`2027-06-0${String(index + 1)}`),
    last_watered_on: calendarDay('2027-06-15'),
  }));
  return { ...bed, containers: [container], plantings };
}

function successionOffered(space: GardenSpace): boolean {
  for (let index = 0; index < 45; index += 1) {
    const today = calendarDay(
      formatIsoDate(addDays(parseIsoDate(calendarDay('2027-06-15')), index)),
    );
    const outcome = runDay({
      at: parseIsoDate(today),
      today,
      units,
      space,
      crops,
      climate,
      forecast,
      forecastReach: 'stops_short_of_today',
      minutesAWeek: null,
      openTasks: [],
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedThisWeek: 0,
    });
    if (outcome.tasks.some((task) => task.template_id.startsWith('sow.succession'))) return true;
  }
  return false;
}

const smallPot: Container = {
  ...firstContainer,
  id: 'small-pot',
  kind: 'container',
  type: 'pot',
  label: 'pot',
  depth_cm: 25,
  volume_l: 10,
  quantity: positiveInt(1),
};

void test('no another-batch card goes to a pot with no room for the batch', () => {
  assert.equal(successionOffered(beansIn(smallPot, 1, 45)), false);
});

void test('a bed with room still gets the next batch', () => {
  assert.equal(successionOffered(beansIn(firstContainer, 1, 12)), true);
});

void test('another crop in the bed does not count against the next batch', () => {
  const beans = beansIn(firstContainer, 1, 6);
  const [bean] = beans.plantings;
  assert.ok(bean);
  const carrots: Planting = {
    ...bean,
    id: 'carrots',
    crop_slug: 'carrot',
    quantity: positiveInt(100),
  };
  assert.equal(successionOffered({ ...beans, plantings: [bean, carrots] }), true);
});
