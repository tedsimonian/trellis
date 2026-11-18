import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, parseIsoDate, readForecast, type StageKey } from '@trellis/domain';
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

await test('a cucumber still in its tray is not asked to put up a trellis', async () => {
  assert.deepEqual(
    await cardsFor('cucumber', 'seedling', '2027-05-01', '2027-05-01', true, 'support.'),
    [],
  );
});

await test('a cucumber planted out is asked to put up a trellis', async () => {
  assert.deepEqual(
    await cardsFor('cucumber', 'seedling', '2027-05-01', '2027-05-01', false, 'support.'),
    ['support.stake'],
  );
});
