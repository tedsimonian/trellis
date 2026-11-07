import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  forecastSchema,
  parseIsoDate,
  readForecast,
  type StageKey,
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

const TODAY = calendarDay('2027-07-10');

async function supportCardsFor(
  stage: StageKey,
  openTasks: readonly Task[] = [],
): Promise<readonly Task[]> {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(loaded);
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
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
  const { cell: climate } = await loadGuardedCell(space, TODAY);
  const outcome = runDay({
    at: parseIsoDate(TODAY),
    today: TODAY,
    units: unitPreferencesFrom(space),
    space,
    crops: indexCropsBySlug(await loadValidatedCrops()),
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
