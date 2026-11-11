import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  addDays,
  differenceInDays,
  formatIsoDate,
  forecastSchema,
  lastUsableDate,
  parseIsoDate,
  WINDOW_BOUNDS_BY_FAMILY,
  type Task,
  MILLISECONDS_PER_HOUR,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { familyOf, templateIdOf } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { type Resolution, simulateSeason } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const LAST_DAY = calendarDay('2027-09-30');

function hitsTheLongestWindow(task: Task): boolean {
  const hours = (task.window_end.getTime() - task.window_start.getTime()) / MILLISECONDS_PER_HOUR;
  return hours >= WINDOW_BOUNDS_BY_FAMILY.acquire.maxHours;
}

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
    .filter((task) => familyOf(templateIdOf(task)) === 'acquire' && !hitsTheLongestWindow(task));
  assert.ok(acquires.length > 0);
  for (const task of acquires) {
    assert.equal(lastUsableDate(task), task.slot_values['needed_by'], task.id);
  }
});

await test('bought plants are due the day before the first day outside, asked for days ahead, not weeks', async () => {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(loaded);
  const account = {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({ ...planting, source: 'seedling' as const })),
  };
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const result = simulateSeason({
    spaces: [account],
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
  const released = (family: string): readonly Resolution[] =>
    result.resolutions.filter((entry) => entry.family === family);
  const buy = released('acquire').find((entry) =>
    entry.task.template_id.startsWith('acquire.plant'),
  );
  const firstDay = released('harden_off')[0];
  assert.ok(buy && firstDay);
  assert.equal(
    buy.task.slot_values['needed_by'],
    formatIsoDate(addDays(parseIsoDate(firstDay.releasedOn), -1)),
  );
  assert.ok(differenceInDays(parseIsoDate(buy.releasedOn), parseIsoDate(firstDay.releasedOn)) <= 3);
  assert.equal(released('pot_on').length, 0);
});
