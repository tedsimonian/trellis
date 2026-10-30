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

const SOWN_ON = calendarDay('2027-05-01');

async function questionsOn(day: string): Promise<readonly string[]> {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  assert.ok(loaded);
  const today = calendarDay(day);
  const space = {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({
      ...planting,
      crop_slug: 'dill',
      status: 'active' as const,
      current_stage_key: 'sown' as const,
      stage_entered_on: SOWN_ON,
      started_on: SOWN_ON,
    })),
  };
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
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
    answered: new Set(),
    unanswered: [],
    releasedThisWeek: 0,
  });
  return outcome.tasks
    .filter((task) => task.template_id.startsWith('observe.'))
    .map((task) => task.template_id);
}

await test('sown dill is not asked about shoots before its shortest germination', async () => {
  assert.deepEqual(await questionsOn('2027-05-05'), []);
});

await test('sown dill is asked whether shoots are up once germination can have finished', async () => {
  assert.deepEqual(await questionsOn('2027-05-10'), ['observe.confirm.germinated']);
});
