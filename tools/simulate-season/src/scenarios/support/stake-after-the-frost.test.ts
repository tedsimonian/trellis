import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, calendarDay, formatIsoDate, parseIsoDate, readForecast } from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const LATE_SEPTEMBER = calendarDay('2027-09-15');

const DAYS_WALKED = 45;

const alone = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
const tomatoInFruit = {
  ...alone,
  plantings: alone.plantings.map((planting) => ({
    ...planting,
    status: 'active' as const,
    current_stage_key: 'fruiting' as const,
    started_on: calendarDay('2027-03-15'),
    stage_entered_on: calendarDay('2027-08-01'),
  })),
};
const recording = readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
const crops = await loadCropIndex();

await test('a tomato in fruit is never told to buy a stake next spring', async () => {
  for (let index = 0; index < DAYS_WALKED; index += 1) {
    const today = calendarDay(formatIsoDate(addDays(parseIsoDate(LATE_SEPTEMBER), index)));
    const climate = await loadClimate(tomatoInFruit, today);
    const outcome = runDay({
      at: parseIsoDate(today),
      today,
      units: unitPreferencesFrom(tomatoInFruit),
      space: tomatoInFruit,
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
    const listsLater = outcome.held.filter(
      (one) => one.family === 'acquire' && one.note?.kind === 'list_opens',
    );
    assert.deepEqual(listsLater, [], today);
  }
});
