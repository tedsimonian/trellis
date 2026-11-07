import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema, type WeeklyTimeBudget } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const LAST_DAY = calendarDay('2027-05-10');

async function frostCardDays(timeBudget: WeeklyTimeBudget | null): Promise<readonly string[]> {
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
    timeBudget,
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: LAST_DAY,
  });
  return result.resolutions
    .filter((entry) => entry.family === 'frost.protect')
    .map((entry) => entry.releasedOn);
}

await test('a small time budget never withholds a frost card', async () => {
  const unbudgeted = await frostCardDays(null);
  assert.ok(unbudgeted.length > 0);
  assert.deepEqual(await frostCardDays('ten_minutes'), unbudgeted);
});
