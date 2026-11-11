import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema, parseIsoDate, readForecast } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

await test('a held sowing names only the dates of the way that planting is sown', async () => {
  const [space] = await loadSpaceFiles(['fixtures/minneapolis-broccoli-alone.yaml']);
  assert.ok(space);
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
  const today = calendarDay('2027-01-15');
  const { cell: climate } = await loadGuardedCell(space, today);
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops: indexCropsBySlug(await loadValidatedCrops()),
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
