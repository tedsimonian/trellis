import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  forecastSchema,
  minutesAWeekForBand,
  parseIsoDate,
  readForecast,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const THE_STAKE_LIST_IS_OPEN = calendarDay('2027-04-22');

const TASKS_ALREADY_RELEASED_THIS_WEEK = 2;

const [alone] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(alone);
const boughtTomato = {
  ...alone,
  plantings: alone.plantings.map((planting) => ({ ...planting, source: 'seedling' as const })),
};
const recording = readForecast(
  forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  ),
);
const { cell: climate } = await loadGuardedCell(alone, THE_STAKE_LIST_IS_OPEN);

await test('a stake to get is released although the week is already full', async () => {
  const outcome = runDay({
    at: parseIsoDate(THE_STAKE_LIST_IS_OPEN),
    today: THE_STAKE_LIST_IS_OPEN,
    units: unitPreferencesFrom(alone),
    space: boughtTomato,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    forecast: recording,
    forecastReach: 'reaches_today',
    minutesAWeek: minutesAWeekForBand('ten_minutes'),
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: TASKS_ALREADY_RELEASED_THIS_WEEK,
  });
  assert.ok(outcome.tasks.some((task) => task.template_id.startsWith('acquire.support')));
});
