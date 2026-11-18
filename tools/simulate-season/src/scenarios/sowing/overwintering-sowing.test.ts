import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, formatIsoDate } from '@trellis/domain';
import { loadSpaceFile } from '@trellis/garden-loader';
import { sowWindowsWhereItGrows } from '@trellis/task-engine';

import { loadClimate, loadCropIndex } from '../fixtures.js';

const MILD_WINTER_LOW_C = -1;
const ZONE_9B_WINTER_LOW_C = -3;
const SEATTLE_WINTER_LOW_C = -8;

async function windowsFor(slug: string, winterLowC: number): Promise<readonly string[][]> {
  const account = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const cell = await loadClimate(account, calendarDay('2027-03-01'));
  const climate = { ...cell, hardiness_zone: '8b', mean_annual_extreme_min_c: winterLowC };
  const crop = (await loadCropIndex()).get(slug);
  assert.ok(crop);
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(weeks);
  return sowWindowsWhereItGrows({ crop, climate, place: { exposure: 'outdoor' }, weeks }, 2027).map(
    (window) => [formatIsoDate(window.opens), formatIsoDate(window.closes)],
  );
}

await test('a half hardy sweet pea is planned for spring only where the usual winter low is as cold as the night that ends it', async () => {
  assert.equal((await windowsFor('sweet-pea', SEATTLE_WINTER_LOW_C)).length, 1);
  assert.equal((await windowsFor('sweet-pea', ZONE_9B_WINTER_LOW_C)).length, 1);
  assert.equal((await windowsFor('sweet-pea', MILD_WINTER_LOW_C)).length, 2);
});

await test('parsley is planned for spring only where a winter ends it, because its emergence figure cannot build an autumn card', async () => {
  assert.equal((await windowsFor('parsley', SEATTLE_WINTER_LOW_C)).length, 1);
});
