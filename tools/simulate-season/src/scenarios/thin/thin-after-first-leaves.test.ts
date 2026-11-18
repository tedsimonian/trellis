import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  type JobDone,
  parseIsoDate,
  readForecast,
  type StageKey,
} from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

async function cardsFor(
  cropSlug: string,
  stage: StageKey,
  enteredOn: string,
  today: string,
  underCover: boolean,
  templatePrefix: string,
  jobsDone: readonly JobDone[] = [],
): Promise<readonly string[]> {
  const loaded = await loadSpaceFile('fixtures/minneapolis-lettuce-alone.yaml');
  const space = {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({
      ...planting,
      crop_slug: cropSlug,
      status: 'active' as const,
      current_stage_key: stage,
      stage_entered_on: calendarDay(enteredOn),
      started_on: calendarDay(enteredOn),
      raised_under_cover: underCover,
      jobs_done: [...jobsDone],
    })),
  };
  const day = calendarDay(today);
  const recording = readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
  const climate = await loadClimate(space, day);
  const outcome = runDay({
    at: parseIsoDate(day),
    today: day,
    units: unitPreferencesFrom(space),
    space,
    crops: await loadCropIndex(),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(day, day) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks
    .filter((task) => task.template_id.startsWith(templatePrefix))
    .map((task) => task.template_id);
}

await test('a carrot that came up today is not asked to thin yet', async () => {
  assert.deepEqual(
    await cardsFor('carrot', 'germinated', '2027-05-01', '2027-05-01', false, 'thin.'),
    [],
  );
});

await test('a carrot is asked to thin once its germinated stage has run its length', async () => {
  assert.deepEqual(
    await cardsFor('carrot', 'germinated', '2027-05-01', '2027-05-11', false, 'thin.'),
    ['thin.seedlings'],
  );
});

await test('a cucumber is asked to thin on the day it is seen at seedling', async () => {
  assert.deepEqual(
    await cardsFor('cucumber', 'seedling', '2027-06-01', '2027-06-01', false, 'thin.'),
    ['thin.seedlings'],
  );
});

await test('a broccoli is asked to thin before it is asked about its proper leaves', async () => {
  const day = ['broccoli', 'germinated', '2027-05-01', '2027-05-11', false] as const;
  assert.deepEqual(await cardsFor(...day, 'thin.'), ['thin.seedlings']);
  assert.deepEqual(await cardsFor(...day, 'observe.confirm.'), []);
});

await test('a broccoli is asked about its proper leaves once it has been thinned', async () => {
  const thinned = [{ template_id: 'thin.seedlings', on: calendarDay('2027-05-11') }];
  assert.deepEqual(
    await cardsFor(
      'broccoli',
      'germinated',
      '2027-05-01',
      '2027-05-12',
      false,
      'observe.confirm.',
      thinned,
    ),
    ['observe.confirm.seedling'],
  );
});

await test('a broccoli whose thin card was let go is asked about its leaves when germinated ends', async () => {
  const day = ['broccoli', 'germinated', '2027-05-01', '2027-05-22', false] as const;
  assert.deepEqual(await cardsFor(...day, 'thin.'), ['thin.seedlings']);
  assert.deepEqual(await cardsFor(...day, 'observe.confirm.'), ['observe.confirm.seedling']);
});
