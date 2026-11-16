import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  forecastDaySchema,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  parseIsoDate,
  type Planting,
  plantingSchema,
  readForecast,
  type TaskCandidate,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import {
  hardeningRunShownOn,
  plantingAfterHardeningDay,
  plantingOnARunOf,
  replaySeason,
} from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');
const COLD_NIGHT_C = 5;
const WARM_NIGHT_C = 15;
const COLD_NIGHT_DATE = '2027-04-29';
const FULL_RUN_DAYS = 14;
const SHORT_RUN_DAYS = 9;

const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(account);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);

function days(lowOn: (date: string) => number) {
  return recording.days.map((day) =>
    forecastDaySchema.parse({
      ...day,
      temperature_min_c: lowOn(day.date),
      temperature_max_c: 24,
      frost_probability: 0,
      frost_band: 'none',
    }),
  );
}

function firstHardeningCard(
  source: 'seed' | 'seedling',
  lowOn: (date: string) => number,
  cropSlug = 'basil',
): TaskCandidate & { readonly on: string } {
  const basil = plantingSchema.parse({
    id: cropSlug,
    container_id: 'back-raised-bed',
    crop_slug: cropSlug,
    quantity: 2,
    source,
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-03-01',
    started_on: '2027-03-01',
    raised_under_cover: true,
  });
  const space: GardenSpace = { ...account, plantings: [basil] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: days(lowOn) }),
    from: FIRST_DAY,
  });
  const card = season.days
    .flatMap((day) => day.released.map((candidate) => ({ ...candidate, on: day.date })))
    .find((candidate) => candidate.template_id.startsWith('harden_off.first_day'));
  assert.ok(card);
  return card;
}

await test('a bought plant gets the short run when every night ahead is mild', () => {
  const card = firstHardeningCard('seedling', () => WARM_NIGHT_C);
  assert.equal(card.slot_values['hardening_days'], SHORT_RUN_DAYS);
});

await test('a bought tender plant gets the full run when a night ahead is under the cold floor', () => {
  const card = firstHardeningCard('seedling', (date) =>
    date === COLD_NIGHT_DATE ? COLD_NIGHT_C : WARM_NIGHT_C,
  );
  assert.equal(card.slot_values['hardening_days'], FULL_RUN_DAYS);
});

await test('a plant raised at home keeps the full run in mild weather', () => {
  const card = firstHardeningCard('seed', () => WARM_NIGHT_C);
  assert.equal(card.slot_values['hardening_days'], FULL_RUN_DAYS);
});

await test('a bought plant whose record states a run too short to draw gets the shortest run', () => {
  const card = firstHardeningCard('seedling', () => WARM_NIGHT_C, 'broccoli');
  assert.equal(card.slot_values['hardening_days'], SHORT_RUN_DAYS);
});

await test('the first card says how long the run it starts lasts', () => {
  const card = firstHardeningCard('seedling', () => WARM_NIGHT_C);
  assert.equal(card.slot_values['hardening_run_days'], SHORT_RUN_DAYS);
});

const LAST_DONE_ON = '2027-04-29';
const NEXT_DAY = calendarDay('2027-04-30');
const COLD_NIGHT_AHEAD = '2027-05-03';

function boughtBasil(progress: object): Planting {
  return plantingSchema.parse({
    id: 'basil',
    container_id: 'back-raised-bed',
    crop_slug: 'basil',
    quantity: 2,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-03-01',
    started_on: '2027-03-01',
    raised_under_cover: true,
    ...progress,
  });
}

function nextHardeningCard(
  basil: Planting,
  from: CalendarDay,
  lowOn: (date: string) => number,
): TaskCandidate | undefined {
  const space: GardenSpace = { ...account, plantings: [basil] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: days(lowOn) }),
    from,
  });
  return season.days.flatMap((day) => day.released).find((card) => card.family === 'harden_off');
}

function nextHoursAfter(progress: object, lowOn: (date: string) => number): unknown {
  const basil = boughtBasil({ last_hardened_off_on: LAST_DONE_ON, ...progress });
  return nextHardeningCard(basil, NEXT_DAY, lowOn)?.slot_values['outdoor_hours'];
}

const mild = () => WARM_NIGHT_C;
const coldAhead = (date: string) => (date === COLD_NIGHT_AHEAD ? COLD_NIGHT_C : WARM_NIGHT_C);

// Michigan State's ramp starts at 1 hour and adds 2 hours a day on the short run, 1 on the full one.
const SHORT_RAMP_HOURS = [1, 3, 5, 7, 9, 11, 12];
const FULL_RAMP_HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const EARLY_DAYS_DONE = 2;
const LATE_DAYS_DONE = 5;

await test('a run that starts short and stays mild follows the short ramp', () => {
  for (const done of [EARLY_DAYS_DONE, LATE_DAYS_DONE]) {
    const progress = { hardening_off_days_done: done, hardening_run_days: SHORT_RUN_DAYS };
    assert.equal(nextHoursAfter(progress, mild), SHORT_RAMP_HOURS[done]);
  }
});

await test('a run that starts full keeps the full ramp once the cold night has passed', () => {
  const progress = { hardening_off_days_done: LATE_DAYS_DONE, hardening_run_days: FULL_RUN_DAYS };
  assert.equal(nextHoursAfter(progress, mild), FULL_RAMP_HOURS[LATE_DAYS_DONE]);
});

await test('a run with days done and no stored length follows the full ramp', () => {
  const progress = { hardening_off_days_done: LATE_DAYS_DONE };
  assert.equal(nextHoursAfter(progress, mild), FULL_RAMP_HOURS[LATE_DAYS_DONE]);
});

await test('a short run lengthens when a cold night enters the forecast', () => {
  const progress = { hardening_off_days_done: EARLY_DAYS_DONE, hardening_run_days: SHORT_RUN_DAYS };
  assert.equal(nextHoursAfter(progress, coldAhead), FULL_RAMP_HOURS[EARLY_DAYS_DONE]);
});

await test('a bought plant started with a cold night ahead keeps the full run after it passes', () => {
  const first = firstHardeningCard('seedling', (date) =>
    date === COLD_NIGHT_DATE ? COLD_NIGHT_C : WARM_NIGHT_C,
  );
  assert.equal(first.slot_values['hardening_run_days'], FULL_RUN_DAYS);
  const firstDay = calendarDay(first.on);
  const afterIt = plantingOnARunOf(
    plantingAfterHardeningDay(boughtBasil({}), firstDay),
    hardeningRunShownOn(first.slot_values),
  );
  const card = nextHardeningCard(afterIt, formatIsoDate(addDays(parseIsoDate(firstDay), 1)), mild);
  assert.equal(card?.slot_values['outdoor_hours'], FULL_RAMP_HOURS[1]);
});

await test('a finished short run stays finished when a cold night enters the forecast', () => {
  const finished = { hardening_off_days_done: SHORT_RUN_DAYS, hardening_run_days: SHORT_RUN_DAYS };
  const basil = boughtBasil({ last_hardened_off_on: LAST_DONE_ON, ...finished });
  assert.equal(nextHardeningCard(basil, NEXT_DAY, coldAhead), undefined);
});

await test('bought basil sharing a bed with basil raised at home gets the full run', () => {
  const homeRaised = { ...boughtBasil({}), id: 'home-basil', source: 'seed' as const };
  const space: GardenSpace = { ...account, plantings: [boughtBasil({}), homeRaised] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: days(mild) }),
    from: FIRST_DAY,
  });
  const card = season.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.template_id.startsWith('harden_off.first_day'));
  assert.equal(card?.slot_values['hardening_days'], FULL_RUN_DAYS);
});

await test('a bought plant gets the full run when the forecast stops short of a week', () => {
  const mildFirst = firstHardeningCard('seedling', mild);
  const lastRow = formatIsoDate(addDays(parseIsoDate(calendarDay(mildFirst.on)), 1));
  const space: GardenSpace = { ...account, plantings: [boughtBasil({})] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({
      ...recording,
      days: days(mild).filter((day) => day.date <= lastRow),
    }),
    from: calendarDay(mildFirst.on),
  });
  const card = season.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.template_id.startsWith('harden_off.first_day'));
  assert.equal(card?.slot_values['hardening_days'], FULL_RUN_DAYS);
});

await test('a short run that lengthens never steps the hours down', () => {
  const doneBeforeTheDrop = 3;
  const progress = {
    hardening_off_days_done: doneBeforeTheDrop,
    hardening_run_days: SHORT_RUN_DAYS,
    hardening_hours_shown: SHORT_RAMP_HOURS[doneBeforeTheDrop - 1],
  };
  assert.equal(nextHoursAfter(progress, coldAhead), SHORT_RAMP_HOURS[doneBeforeTheDrop - 1]);
});

await test('a short run that has had its first night out keeps its nights when a cold night comes', () => {
  const firstNightOut = SHORT_RAMP_HOURS.length + 1;
  const basil = boughtBasil({
    last_hardened_off_on: LAST_DONE_ON,
    hardening_off_days_done: firstNightOut,
    hardening_run_days: SHORT_RUN_DAYS,
    hardening_hours_shown: SHORT_RAMP_HOURS.at(-1),
  });
  const card = nextHardeningCard(basil, NEXT_DAY, coldAhead);
  assert.equal(card?.rule_id, 'harden_off.overnight');
  assert.equal(card.slot_values['outdoor_hours'], undefined);
});

const COLD_NIGHT_LATER = '2027-05-09';
const coldLater = (date: string) => (date === COLD_NIGHT_LATER ? COLD_NIGHT_C : WARM_NIGHT_C);
const DAYS_FOLLOWED = 6;

function hardeningCardOn(
  basil: Planting,
  on: CalendarDay,
  lowOn: (date: string) => number,
): TaskCandidate | undefined {
  const space: GardenSpace = { ...account, plantings: [basil] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: days(lowOn) }),
    from: on,
  });
  return season.days
    .find((day) => day.date === on)
    ?.released.find((card) => card.family === 'harden_off');
}

await test('a short run lengthened by a cold night never asks for fewer hours on a later day', () => {
  let basil = boughtBasil({
    last_hardened_off_on: LAST_DONE_ON,
    hardening_off_days_done: EARLY_DAYS_DONE,
    hardening_run_days: SHORT_RUN_DAYS,
    hardening_hours_shown: SHORT_RAMP_HOURS[EARLY_DAYS_DONE - 1],
  });
  const asked: unknown[] = [];
  let on = NEXT_DAY;
  for (let followed = 0; followed < DAYS_FOLLOWED; followed += 1) {
    const card = hardeningCardOn(basil, on, coldLater);
    assert.ok(card);
    asked.push(card.slot_values['outdoor_hours']);
    basil = plantingOnARunOf(
      plantingAfterHardeningDay(basil, on),
      hardeningRunShownOn(card.slot_values),
    );
    on = formatIsoDate(addDays(parseIsoDate(on), 1));
  }
  assert.equal(basil.hardening_run_days, FULL_RUN_DAYS);
  asked.slice(1).forEach((hours, at) => {
    assert.ok(Number(hours) >= Number(asked[at]), `day ${String(at + 2)} asked ${String(asked)}`);
  });
});

function plannedBasil(): Planting {
  return plantingSchema.parse({
    id: 'basil',
    container_id: 'back-raised-bed',
    crop_slug: 'basil',
    quantity: 2,
    source: 'seedling',
    status: 'planned',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-03-01',
    raised_under_cover: true,
  });
}

function lastDatedBuyCardOf(
  lowOn: (date: string) => number,
): TaskCandidate & { readonly on: string } {
  const space: GardenSpace = { ...account, plantings: [plannedBasil()] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: days(lowOn) }),
    from: FIRST_DAY,
  });
  const dated = season.days
    .flatMap((day) => day.released.map((candidate) => ({ ...candidate, on: day.date })))
    .filter(
      (card) => card.template_id.startsWith('acquire.plant') && 'needed_by' in card.slot_values,
    );
  const buy = dated.at(-1);
  assert.ok(buy);
  return buy;
}

await test('the buy card reads the nights from the day hardening starts, not from the buy day', () => {
  const lastBuyDay = String(lastDatedBuyCardOf(mild).slot_values['needed_by']);
  const startsOn = formatIsoDate(addDays(parseIsoDate(calendarDay(lastBuyDay)), 1));
  const coldBeforeIt = (date: string) => (date < startsOn ? COLD_NIGHT_C : WARM_NIGHT_C);
  assert.equal(lastDatedBuyCardOf(coldBeforeIt).slot_values['hardening_days'], SHORT_RUN_DAYS);
  const coldOnIt = (date: string) => (date === startsOn ? COLD_NIGHT_C : WARM_NIGHT_C);
  assert.equal(lastDatedBuyCardOf(coldOnIt).slot_values['hardening_days'], FULL_RUN_DAYS);
});
