import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  countsTowardTheWeeklyBudget,
  forecastSchema,
  type TaskFamily,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from './simulate.js';

const FIRST_DAY = calendarDay('2027-04-20');
const LAST_DAY = calendarDay('2027-09-30');

async function releasedFamilies(
  timeBudget: WeeklyTimeBudget | null,
): Promise<ReadonlyMap<TaskFamily, number>> {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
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
    timeBudget,
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: LAST_DAY,
  });
  const counts = new Map<TaskFamily, number>();
  for (const entry of result.resolutions) {
    counts.set(entry.family, (counts.get(entry.family) ?? 0) + 1);
  }
  return counts;
}

const WATERING: readonly TaskFamily[] = ['water.outdoor', 'water.indoor', 'water.greenhouse'];

function released(counts: ReadonlyMap<TaskFamily, number>, families: readonly TaskFamily[]) {
  return families.reduce((sum, family) => sum + (counts.get(family) ?? 0), 0);
}

await test('ten minutes a week still waters on the same cadence as no budget', async () => {
  const unbudgeted = await releasedFamilies(null);
  const tenMinutes = await releasedFamilies('ten_minutes');
  assert.ok(released(unbudgeted, WATERING) > 0);
  assert.equal(released(tenMinutes, WATERING), released(unbudgeted, WATERING));
});

await test('ten minutes a week still asks the plant check-ins', async () => {
  const unbudgeted = await releasedFamilies(null);
  const tenMinutes = await releasedFamilies('ten_minutes');
  assert.ok(released(unbudgeted, ['observe.confirm']) > 0);
  assert.equal(
    released(tenMinutes, ['observe.confirm']),
    released(unbudgeted, ['observe.confirm']),
  );
});

await test('frost, heat, hardening, watering and check-ins stay outside the weekly total', () => {
  const outside: readonly TaskFamily[] = [
    'frost.protect',
    'heat.protect',
    'harden_off',
    ...WATERING,
    'observe.confirm',
  ];
  for (const family of outside) assert.equal(countsTowardTheWeeklyBudget(family), false, family);
  assert.equal(countsTowardTheWeeklyBudget('harvest'), true);
  assert.equal(countsTowardTheWeeklyBudget('sow.direct'), true);
});
