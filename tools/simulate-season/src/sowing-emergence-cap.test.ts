import assert from 'node:assert/strict';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, formatIsoDate } from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { sowWindowsWhereItGrows } from '@trellis/task-engine';

const MAY_25 = 145;
const SEPTEMBER_1 = 244;

await test('a short season shuts the parsley sowing on the last day it can still come up before frost', async () => {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(account);
  const { cell } = await loadGuardedCell(account, calendarDay('2027-03-01'));
  const climate = {
    ...cell,
    last_spring_frost: { p10_day_of_year: 135, p50_day_of_year: MAY_25, p90_day_of_year: 155 },
    first_autumn_frost: {
      p10_day_of_year: 234,
      p50_day_of_year: SEPTEMBER_1,
      p90_day_of_year: 254,
    },
  };
  const parsley = indexCropsBySlug(await loadValidatedCrops()).get('parsley');
  assert.ok(parsley);
  const weeks = parsley.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(weeks);
  const windows = sowWindowsWhereItGrows(parsley, climate, 2027, weeks, { exposure: 'outdoor' });
  assert.deepEqual(
    windows.map((window) => [formatIsoDate(window.opens), formatIsoDate(window.closes)]),
    [['2027-04-27', '2027-08-04']],
  );
});
