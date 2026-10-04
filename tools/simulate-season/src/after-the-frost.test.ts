import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, parseIsoDate } from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { nextSowWindow, sowingOutlookFor } from '@trellis/task-engine';

const AFTER_THE_FROST = parseIsoDate(calendarDay('2027-10-20'));
const NEW_YEAR = parseIsoDate(calendarDay('2028-01-01'));

await test('no outdoor sowing is planned after the first frost, only next spring', async () => {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
  assert.ok(account);
  const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-10-20'));
  const crops = await loadValidatedCrops();
  for (const crop of crops) {
    const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) continue;
    const window = nextSowWindow(crop, climate, AFTER_THE_FROST, weeks, 'outdoor');
    assert.ok(window === null || window.opens.getTime() >= NEW_YEAR.getTime(), crop.slug);
    const outlook = sowingOutlookFor(crop, climate, AFTER_THE_FROST, 'outdoor');
    assert.notEqual(outlook.kind, 'shut', crop.slug);
  }
});
