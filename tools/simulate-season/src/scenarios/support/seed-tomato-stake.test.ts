import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const LAST_DAY = calendarDay('2027-06-30');

await test('a seed-raised tomato is asked to get a stake before it is asked to put one in', async () => {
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
    timeBudget: 'ten_minutes',
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: LAST_DAY,
  });
  const releasedOn = (templatePrefix: string) =>
    result.resolutions.find((entry) => entry.task.template_id.startsWith(templatePrefix))
      ?.releasedOn;
  const putItIn = releasedOn('support.');
  const getIt = releasedOn('acquire.support');
  assert.ok(putItIn !== undefined);
  assert.ok(getIt !== undefined && getIt < putItIn);
});
