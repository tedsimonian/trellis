import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, parseIsoDate, readForecast, type StageKey, type Task } from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const TODAY = calendarDay('2027-07-10');

async function supportCardsFor(
  stage: StageKey,
  openTasks: readonly Task[] = [],
): Promise<readonly Task[]> {
  const loaded = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const space = {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({
      ...planting,
      source: 'seedling' as const,
      status: 'active' as const,
      current_stage_key: stage,
      stage_entered_on: TODAY,
      started_on: TODAY,
      raised_under_cover: false,
    })),
  };
  const recording = readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
  const climate = await loadClimate(space, TODAY);
  const outcome = runDay({
    at: parseIsoDate(TODAY),
    today: TODAY,
    units: unitPreferencesFrom(space),
    space,
    crops: await loadCropIndex(),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(TODAY, TODAY) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks,
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks.filter((task) => task.template_id.startsWith('support.'));
}

async function supportJobsFor(stage: StageKey): Promise<readonly string[]> {
  return (await supportCardsFor(stage)).map((task) => task.template_id);
}

await test('a tomato set up already fruiting is asked to tie, not to stake', async () => {
  assert.deepEqual(await supportJobsFor('fruiting'), ['support.tie']);
});

await test('a tomato growing leaves is still asked to stake', async () => {
  assert.deepEqual(await supportJobsFor('vegetative'), ['support.stake']);
});

await test('an open stake card is not joined by a tie card once the tomato flowers', async () => {
  const staking = await supportCardsFor('vegetative');
  assert.deepEqual(await supportCardsFor('flowering', staking), []);
});
