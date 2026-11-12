import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  forecastSchema,
  parseIsoDate,
  readForecast,
  TASK_VOLUME_CAPS,
  type Task,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const SOWN_ON = calendarDay('2027-05-01');
const FIVE_DAYS_AFTER_SOWING = calendarDay('2027-05-06');
const OPEN_FOR_DAYS = 30;
const SHOOTS_CHECK_IN = 'observe.confirm.germinated';

async function radishSown() {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  assert.ok(loaded);
  return {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({
      ...planting,
      crop_slug: 'radish',
      status: 'active' as const,
      current_stage_key: 'sown' as const,
      stage_entered_on: SOWN_ON,
      started_on: SOWN_ON,
    })),
  };
}

async function recordedForecast() {
  return readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
}

async function templatesOn(openCards: number): Promise<readonly string[]> {
  const space = await radishSown();
  const today = FIVE_DAYS_AFTER_SOWING;
  const recording = await recordedForecast();
  const { cell: climate } = await loadGuardedCell(space, today);
  const context = {
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(today, today) },
    forecastReach: 'stops_short_of_today' as const,
    minutesAWeek: null,
    recentlyReleased: [],
    answered: new Set<string>(),
    unanswered: [],
    toldTooLate: new Set<string>(),
    releasedThisWeek: 0,
  };
  const bare = runDay({ ...context, openTasks: [] });
  const [anyCard] = bare.tasks.filter((task) => !task.template_id.startsWith('observe.'));
  assert.ok(anyCard);
  const supplyCards: readonly Task[] = Array.from({ length: openCards }, (_, index) => ({
    ...anyCard,
    id: `open-supply-${String(index)}`,
    planting_id: null,
    template_id: 'acquire.seed',
    window_start: parseIsoDate(today),
    window_end: addDays(parseIsoDate(today), OPEN_FOR_DAYS),
  }));
  return runDay({ ...context, openTasks: supplyCards }).tasks.map((task) => task.template_id);
}

await test('a radish sown 5 days ago is asked about shoots with the space full of open cards', async () => {
  assert.ok((await templatesOn(0)).includes(SHOOTS_CHECK_IN));
  assert.ok((await templatesOn(TASK_VOLUME_CAPS.maxOpenPerSpace)).includes(SHOOTS_CHECK_IN));
});
