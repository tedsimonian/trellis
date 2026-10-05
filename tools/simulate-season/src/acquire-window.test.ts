import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  dayAndShortMonth,
  forecastSchema,
  lastUsableDate,
  WINDOW_BOUNDS_BY_FAMILY,
  type Task,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { familyOf } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from './simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const LAST_DAY = calendarDay('2027-09-30');

function hitsTheLongestWindow(task: Task): boolean {
  const hours = (task.window_end.getTime() - task.window_start.getTime()) / MILLISECONDS_PER_HOUR;
  return hours >= WINDOW_BOUNDS_BY_FAMILY.acquire.maxHours;
}

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

await test('the last day to get a supply is the day the card says it is needed by', async () => {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-nine-crop-bed.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const result = simulateSeason({
    spaces,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: LAST_DAY,
  });
  const acquires = result.resolutions
    .map((entry) => entry.task)
    .filter((task) => familyOf(task.template_id) === 'acquire' && !hitsTheLongestWindow(task));
  assert.ok(acquires.length > 0);
  for (const task of acquires) {
    assert.equal(dayAndShortMonth(lastUsableDate(task)), task.slot_values['needed_by'], task.id);
  }
});
