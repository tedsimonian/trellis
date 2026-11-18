import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';
import { loadSpaceFiles, unitPreferencesFrom } from '@trellis/garden-loader';

import { simulateSeason } from '../../simulate.js';
import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const FIRST_DAY = calendarDay('2027-03-01');
const LAST_DAY = calendarDay('2027-06-30');

await test('a seed-raised tomato is asked to get a stake before it is asked to put one in', async () => {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
  const climate = await loadClimate(account, FIRST_DAY);
  const result = simulateSeason({
    spaces,
    crops: await loadCropIndex(),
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
