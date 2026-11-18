import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, formatIsoDate } from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { nextSowWindow, sowWindowsWhereItGrows } from '@trellis/task-engine';

import { simulateSeason } from '../../simulate.js';
import {
  FLAGSTAFF_RECORDING,
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
} from '../fixtures.js';

const MAY_25 = 145;
const SEPTEMBER_1 = 244;

await test('a short season shuts the parsley sowing on the last day it can still come up before frost', async () => {
  const account = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const cell = await loadClimate(account, calendarDay('2027-03-01'));
  const climate = {
    ...cell,
    last_spring_frost: { p10_day_of_year: 135, p50_day_of_year: MAY_25, p90_day_of_year: 155 },
    first_autumn_frost: {
      p10_day_of_year: 234,
      p50_day_of_year: SEPTEMBER_1,
      p90_day_of_year: 254,
    },
  };
  const parsley = (await loadCropIndex()).get('parsley');
  assert.ok(parsley);
  const weeks = parsley.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(weeks);
  const windows = sowWindowsWhereItGrows(
    { crop: parsley, climate, place: { exposure: 'outdoor' }, weeks },
    2027,
  );
  assert.deepEqual(
    windows.map((window) => [formatIsoDate(window.opens), formatIsoDate(window.closes)]),
    [['2027-04-27', '2027-08-04']],
  );
});

await test('a place that never reaches the killing low keeps its carrot sowing open through autumn', async () => {
  const account = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const cell = await loadClimate(account, calendarDay('2027-03-01'));
  const climate = {
    ...cell,
    mean_annual_extreme_min_c: 1.5,
    last_spring_frost: { p10_day_of_year: 5, p50_day_of_year: 18, p90_day_of_year: 40 },
    first_autumn_frost: { p10_day_of_year: 335, p50_day_of_year: 349, p90_day_of_year: 360 },
  };
  const carrot = (await loadCropIndex()).get('carrot');
  assert.ok(carrot);
  const weeks = carrot.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(weeks);
  const windows = sowWindowsWhereItGrows(
    { crop: carrot, climate, place: { exposure: 'outdoor' }, weeks },
    2027,
  );
  const [spring, autumn] = windows;
  assert.ok(spring && autumn);
  assert.equal(windows.length, 2);
  assert.equal(formatIsoDate(autumn.opens), formatIsoDate(spring.closes));
  const [nextSpring] = sowWindowsWhereItGrows(
    { crop: carrot, climate, place: { exposure: 'outdoor' }, weeks },
    2028,
  );
  assert.ok(nextSpring);
  assert.equal(formatIsoDate(autumn.closes), formatIsoDate(nextSpring.opens));
});

await test("a place that never reaches the killing low keeps last autumn's carrot sowing open after New Year", async () => {
  const account = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const cell = await loadClimate(account, calendarDay('2027-03-01'));
  const climate = {
    ...cell,
    mean_annual_extreme_min_c: 1.5,
    last_spring_frost: { p10_day_of_year: 25, p50_day_of_year: 40, p90_day_of_year: 55 },
    first_autumn_frost: { p10_day_of_year: 335, p50_day_of_year: 349, p90_day_of_year: 360 },
  };
  const carrot = (await loadCropIndex()).get('carrot');
  assert.ok(carrot);
  const weeks = carrot.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(weeks);
  const query = { crop: carrot, climate, place: { exposure: 'outdoor' as const }, weeks };
  const [, autumn] = sowWindowsWhereItGrows(query, 2027);
  assert.ok(autumn);
  const newYear = new Date(Date.UTC(2028, 0, 5));
  assert.ok(newYear.getTime() < autumn.closes.getTime());
  const open = nextSowWindow(query, newYear);
  assert.ok(open);
  assert.ok(open.opens.getTime() <= newYear.getTime());
  assert.equal(formatIsoDate(open.closes), formatIsoDate(autumn.closes));
});

await test('a place that never reaches the killing low opens the turnip autumn sowing in autumn and runs it into spring', async () => {
  const account = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const cell = await loadClimate(account, calendarDay('2027-03-01'));
  const climate = {
    ...cell,
    mean_annual_extreme_min_c: 1.5,
    last_spring_frost: { p10_day_of_year: 5, p50_day_of_year: 18, p90_day_of_year: 40 },
    first_autumn_frost: { p10_day_of_year: 335, p50_day_of_year: 349, p90_day_of_year: 360 },
  };
  const turnip = (await loadCropIndex()).get('turnip');
  assert.ok(turnip);
  const weeks = turnip.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(weeks);
  const query = { crop: turnip, climate, place: { exposure: 'outdoor' as const }, weeks };
  const [spring, autumn] = sowWindowsWhereItGrows(query, 2027);
  const [nextSpring] = sowWindowsWhereItGrows(query, 2028);
  assert.ok(spring && autumn && nextSpring);
  assert.equal(formatIsoDate(autumn.opens), '2027-09-15');
  assert.equal(formatIsoDate(autumn.closes), formatIsoDate(nextSpring.opens));
});

await test('a place that never reaches the killing low runs the parsley autumn sowing into spring', async () => {
  const account = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const cell = await loadClimate(account, calendarDay('2027-03-01'));
  const climate = {
    ...cell,
    mean_annual_extreme_min_c: 1.5,
    last_spring_frost: { p10_day_of_year: 25, p50_day_of_year: 40, p90_day_of_year: 55 },
    first_autumn_frost: { p10_day_of_year: 335, p50_day_of_year: 349, p90_day_of_year: 360 },
  };
  const parsley = (await loadCropIndex()).get('parsley');
  assert.ok(parsley);
  const weeks = parsley.sowing.sow_outdoor_weeks_relative_to_last_frost;
  assert.ok(weeks);
  const query = { crop: parsley, climate, place: { exposure: 'outdoor' as const }, weeks };
  const [, autumn] = sowWindowsWhereItGrows(query, 2027);
  const [nextSpring] = sowWindowsWhereItGrows(query, 2028);
  assert.ok(autumn && nextSpring);
  const october = new Date(Date.UTC(2027, 9, 15));
  assert.ok(autumn.opens.getTime() <= october.getTime());
  assert.equal(formatIsoDate(autumn.closes), formatIsoDate(nextSpring.opens));
});

await test('a Flagstaff gardener who plans parsley is still asked to sow it', async () => {
  const flagstaff = await loadSpaceFile('fixtures/flagstaff-direct-sown.yaml');
  const [planting] = flagstaff.plantings;
  assert.ok(planting);
  const space = {
    ...flagstaff,
    plantings: [
      {
        ...planting,
        id: 'planting-parsley',
        crop_slug: 'parsley',
        cultivar: undefined,
        status: 'planned' as const,
        current_stage_key: 'sown' as const,
      },
    ],
  };
  const from = calendarDay('2027-03-01');
  const recording = await loadSeasonRecording(FLAGSTAFF_RECORDING);
  const climate = await loadClimate(space, from);
  const result = simulateSeason({
    spaces: [space],
    crops: await loadCropIndex(),
    climate,
    recording,
    units: unitPreferencesFrom(space),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from,
    to: calendarDay('2027-10-31'),
  });
  assert.ok(result.resolutions.some((entry) => entry.task.template_id.startsWith('sow.direct')));
});
