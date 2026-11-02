import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema';
import {
  calendarDay,
  type ClimateCell,
  fromDayOfYear,
  lastDayHasPassed,
  parseIsoDate,
  type GrowingPlace,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import {
  lastSowingThatMatures,
  nextSowWindow,
  seasonYearFor,
  sowingOutlookFor,
} from '@trellis/task-engine';

const AFTER_THE_FROST = parseIsoDate(calendarDay('2027-10-20'));
const NEW_YEAR = parseIsoDate(calendarDay('2028-01-01'));
const OUTDOOR: GrowingPlace = { exposure: 'outdoor' };

await test('no outdoor sowing is planned after the first frost, only next spring', async () => {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
  assert.ok(account);
  const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-10-20'));
  const crops = await loadValidatedCrops();
  for (const crop of crops) {
    const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) continue;
    const window = nextSowWindow({ crop, climate, place: OUTDOOR, weeks }, AFTER_THE_FROST);
    assert.ok(window === null || window.opens.getTime() >= NEW_YEAR.getTime(), crop.slug);
    const outlook = sowingOutlookFor(crop, climate, AFTER_THE_FROST, OUTDOOR);
    assert.notEqual(outlook.kind, 'shut', crop.slug);
  }
});

function stillMaturesIn2027(crop: CropRecord, climate: ClimateCell, at: Date): boolean {
  const query = { crop, climate, place: OUTDOOR };
  if (seasonYearFor(query, at) !== 2027) return true;
  const last = lastSowingThatMatures(query, 2027);
  return last === null || !lastDayHasPassed(last, at);
}

await test('between the first frosts no crop is held in a year it can no longer mature in', async () => {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
  assert.ok(account);
  const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-10-20'));
  const crops = await loadValidatedCrops();
  const { p10_day_of_year: early, p50_day_of_year: average } = climate.first_autumn_frost;
  assert.ok(early < average);
  for (let day = early + 1; day <= average; day += 1) {
    const at = fromDayOfYear(2027, day);
    for (const crop of crops) {
      assert.ok(stillMaturesIn2027(crop, climate, at), `${crop.slug} on day ${day}`);
    }
  }
});

await test('a late-summer sign-up before the first frost always has a crop it can still grow', async () => {
  const [account] = await loadSpaceFiles(['fixtures/flagstaff-raised-bed.yaml']);
  assert.ok(account);
  const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-07-01'));
  const crops = await loadValidatedCrops();
  const frost = climate.first_autumn_frost.p10_day_of_year;
  for (let day = 182; day <= frost; day += 1) {
    const at = fromDayOfYear(2027, day);
    const growable = crops.some((crop) => {
      const query = { crop, climate, place: OUTDOOR };
      const year = seasonYearFor(query, at);
      const last = lastSowingThatMatures(query, year);
      const outlook = sowingOutlookFor(crop, climate, at, OUTDOOR);
      return outlook.kind !== 'shut' && (last === null || !lastDayHasPassed(last, at));
    });
    assert.ok(growable, `day ${day}`);
  }
});
