import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, parseIsoDate, readForecast } from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

await test('a held sowing names only the dates of the way that planting is sown', async () => {
  const space = await loadSpaceFile('fixtures/minneapolis-broccoli-alone.yaml');
  const recording = readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
  const today = calendarDay('2027-01-15');
  const climate = await loadClimate(space, today);
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops: await loadCropIndex(),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(today, today) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  const notes = outcome.held.flatMap((entry) =>
    entry.note?.kind === 'sowing_opens' ? [[entry.family, entry.note]] : [],
  );
  assert.deepEqual(notes, [
    [
      'sow.direct',
      {
        kind: 'sowing_opens',
        opens_on: '2027-03-31',
        indoors: null,
        outdoors: { opens_on: '2027-03-31', last_sowing_on: '2027-06-18' },
      },
    ],
  ]);
});
