import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  type Container,
  countsTowardTheWeeklyBudget,
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  minutesAWeekForBand,
  parseIsoDate,
  type Planting,
  readForecast,
  TASK_VOLUME_CAPS,
  type Task,
  type TaskFamily,
  type WeeklyTimeBudget,
  weeklyReleaseCap,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { countsTowardTheWeek, releasedAgainstTheWeek, runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from './simulate.js';

const FIRST_DAY = calendarDay('2027-04-20');
const LAST_DAY = calendarDay('2027-09-30');

const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const TEN_MINUTES = minutesAWeekForBand('ten_minutes');

async function releasedFamilies(
  timeBudget: WeeklyTimeBudget | null,
): Promise<ReadonlyMap<TaskFamily, number>> {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const result = simulateSeason({
    spaces,
    crops,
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

await test('sowing, frost, heat, hardening, watering and check-ins stay outside the weekly total', () => {
  const outside: readonly TaskFamily[] = [
    'sow.indoor',
    'sow.direct',
    'frost.protect',
    'heat.protect',
    'harden_off',
    ...WATERING,
    'observe.confirm',
  ];
  for (const family of outside) assert.equal(countsTowardTheWeeklyBudget(family), false, family);
  assert.equal(countsTowardTheWeeklyBudget('harvest'), true);
  assert.equal(countsTowardTheWeeklyBudget('support'), true);
});

async function dayOn(
  space: GardenSpace,
  date: CalendarDay,
  openTasks: readonly Task[],
  releasedThisWeek: number,
) {
  const { cell: climate } = await loadGuardedCell(space, date);
  const reading = readForecast(recording);
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  return runDay({
    at: parseIsoDate(date),
    today: date,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: { ...reading, days: reading.days.narrowedTo(date, last) },
    forecastReach: 'reaches_today',
    minutesAWeek: TEN_MINUTES,
    openTasks,
    answered: new Set(),
    unanswered: [],
    releasedThisWeek,
  });
}

async function twelveDryBeds(): Promise<GardenSpace> {
  const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(fixture);
  const [bed] = fixture.containers;
  const [tomato] = fixture.plantings;
  assert.ok(bed && tomato);
  const beds: Container[] = Array.from({ length: 12 }, (_, index) => ({
    ...bed,
    id: `bed-${String(index)}`,
    label: `bed ${String(index)}`,
  }));
  const plantings: Planting[] = beds.map((one) => ({
    ...tomato,
    id: `tomato-in-${one.id}`,
    container_id: one.id,
    status: 'active',
    current_stage_key: 'fruiting',
    stage_entered_on: calendarDay('2027-07-01'),
    last_watered_on: calendarDay('2027-07-01'),
  }));
  return { ...fixture, containers: beds, plantings };
}

await test('watering past the weekly budget still keeps to the daily and open-card caps', async () => {
  const space = await twelveDryBeds();
  const open: Task[] = [];
  for (let offset = 0; offset < 4; offset += 1) {
    const date = calendarDay(formatIsoDate(addDays(parseIsoDate('2027-07-06'), offset)));
    const day = await dayOn(space, date, open, 50);
    assert.ok(
      day.released.every((one) => WATERING.includes(one.family)),
      date,
    );
    assert.ok(day.released.length <= TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay, date);
    if (offset === 0) {
      assert.equal(day.released.length, TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    }
    open.push(...day.tasks);
    assert.ok(open.length <= TASK_VOLUME_CAPS.maxOpenPerSpace, date);
  }
  assert.equal(open.length, TASK_VOLUME_CAPS.maxOpenPerSpace);
});

await test('a seed card that pays for a sowing does not use up the week', async () => {
  const [space] = await loadSpaceFiles(['fixtures/minneapolis-nine-crop-bed.yaml']);
  assert.ok(space);
  const day = await dayOn(space, calendarDay('2027-04-01'), [], 1);
  const families = day.released.map((one) => one.family);
  assert.ok(families.includes('sow.indoor'));
  assert.equal(families.filter((family) => family === 'acquire').length, 2);
});

await test('seed cards released one day leave the next days of the week for other jobs', async () => {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-nine-crop-bed.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const first = calendarDay('2027-03-01');
  const last = calendarDay('2027-03-07');
  const { cell: climate } = await loadGuardedCell(account, first);
  const { resolutions } = simulateSeason({
    spaces,
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: 'ten_minutes',
    behaviour: 'diligent',
    seed: 'trellis',
    from: first,
    to: last,
  });
  const cap = weeklyReleaseCap(TEN_MINUTES ?? 0);
  const onDayOne = resolutions.filter((entry) => entry.releasedOn === first);
  assert.ok(onDayOne.filter((entry) => entry.family === 'acquire').length >= cap);
  assert.equal(releasedAgainstTheWeek(onDayOne.map((entry) => entry.task)), 0);
  assert.equal(releasedAgainstTheWeek(resolutions.map((entry) => entry.task)), cap);
});

async function broccoliAlone(): Promise<GardenSpace> {
  const [space] = await loadSpaceFiles(['fixtures/minneapolis-nine-crop-bed.yaml']);
  assert.ok(space);
  return { ...space, plantings: space.plantings.filter((one) => one.id === 'planting-broccoli') };
}

await test('a seed card for a sowing still weeks away waits for the weekly budget', async () => {
  const space = await broccoliAlone();
  const cap = weeklyReleaseCap(TEN_MINUTES ?? 0);
  const early = await dayOn(space, calendarDay('2027-03-10'), [], cap);
  assert.deepEqual(early.released, []);
  assert.ok(
    early.judged.some(
      (one) =>
        one.candidate.family === 'acquire' && one.reason?.startsWith('this gardener asked for'),
    ),
  );
  const sowingDay = await dayOn(space, calendarDay('2027-03-27'), [], cap);
  assert.deepEqual(sowingDay.released.map((one) => one.family).sort(), ['acquire', 'sow.direct']);
});

await test('a compost card counts toward the week unless it pays for the sowing of its own plant', () => {
  const compost = { template_id: 'acquire.growing_medium', planting_id: 'tomato' };
  const transplant = { template_id: 'transplant.plant_out', planting_id: 'tomato' };
  const sowing = { template_id: 'sow.direct.open_window', planting_id: 'tomato' };
  const otherSowing = { template_id: 'sow.direct.open_window', planting_id: 'basil' };
  assert.equal(countsTowardTheWeek(compost, [compost, transplant]), true);
  assert.equal(countsTowardTheWeek(compost, [compost, otherSowing]), true);
  assert.equal(countsTowardTheWeek(compost, [compost]), true);
  assert.equal(countsTowardTheWeek(compost, [compost, sowing]), false);
});
