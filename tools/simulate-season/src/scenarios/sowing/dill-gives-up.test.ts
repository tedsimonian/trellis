import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  lastUsableDate,
  parseIsoDate,
  readForecast,
  type Task,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import {
  plantingAfterLookSaidNotYet,
  plantingAfterResowing,
  runDay,
  standingOn,
} from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const SOWN_ON = calendarDay('2027-05-01');
const LATE_SOWN_ON = calendarDay('2027-09-05');
const DAYS_BETWEEN_LOOKS = 4;
const LOOKS = 'observe.confirm.germinated';
const EXIT = 'observe.exit.germinated';

const crops = indexCropsBySlug(await loadValidatedCrops());
const dill = (() => {
  const record = crops.get('dill');
  assert.ok(record);
  return record;
})();
const sownBand = dill.stages.find((stage) => stage.stage_key === 'sown')?.typical_duration_days;
assert.ok(sownBand !== undefined);
const { max: longestStay, min: shortestStay } = sownBand;

function dayAfter(day: CalendarDay, days: number): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), days));
}

const PAST_LONGEST = dayAfter(SOWN_ON, longestStay);
const BEFORE_LONGEST = dayAfter(SOWN_ON, longestStay - 1);

async function dillSown(sownOn: CalendarDay): Promise<GardenSpace> {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  assert.ok(loaded);
  return {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({
      ...planting,
      crop_slug: 'dill',
      status: 'active' as const,
      current_stage_key: 'sown' as const,
      stage_entered_on: sownOn,
      started_on: sownOn,
    })),
  };
}

async function spaceSaidNotYetOn(
  days: readonly CalendarDay[],
  sownOn: CalendarDay = SOWN_ON,
): Promise<GardenSpace> {
  const space = await dillSown(sownOn);
  return {
    ...space,
    plantings: space.plantings.map((planting) =>
      days.reduce(
        (carried, day) => plantingAfterLookSaidNotYet(dill, carried, 'germinated', day),
        planting,
      ),
    ),
  };
}

async function observationsOn(
  space: GardenSpace,
  today: CalendarDay,
  recentlyReleased: readonly Task[] = [],
): Promise<readonly Task[]> {
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
  const { cell: climate } = await loadGuardedCell(space, today);
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(today, today) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased,
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks.filter((task) => task.template_id.startsWith('observe.'));
}

async function cardsOn(
  space: GardenSpace,
  today: CalendarDay,
  recentlyReleased: readonly Task[] = [],
): Promise<readonly string[]> {
  const cards = await observationsOn(space, today, recentlyReleased);
  return cards.map((task) => task.template_id);
}

const SECOND = dayAfter(PAST_LONGEST, DAYS_BETWEEN_LOOKS);
const NEXT_LOOK = dayAfter(SECOND, DAYS_BETWEEN_LOOKS);

await test('one Not yet past the longest stay is asked again as a look', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST]);
  assert.deepEqual(await cardsOn(space, dayAfter(PAST_LONGEST, DAYS_BETWEEN_LOOKS)), [LOOKS]);
});

await test('two Not-yets past the longest stay replace the look with the way out', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST, SECOND]);
  assert.deepEqual(await cardsOn(space, NEXT_LOOK), [EXIT]);
});

await test('a Not yet before the longest stay does not count', async () => {
  const space = await spaceSaidNotYetOn([BEFORE_LONGEST, PAST_LONGEST]);
  assert.deepEqual(await cardsOn(space, NEXT_LOOK), [LOOKS]);
});

await test('the way out offers to sow again while sowing is open', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST, SECOND]);
  const [card] = await observationsOn(space, NEXT_LOOK);
  assert.equal(card?.card_body, 'Nothing up yet? Sow again, or take it as failed.');
});

await test('the way out only takes it as failed once sowing has closed', async () => {
  const pastLongest = dayAfter(LATE_SOWN_ON, longestStay);
  const second = dayAfter(pastLongest, DAYS_BETWEEN_LOOKS);
  const space = await spaceSaidNotYetOn([pastLongest, second], LATE_SOWN_ON);
  const [card] = await observationsOn(space, dayAfter(second, DAYS_BETWEEN_LOOKS));
  assert.equal(card?.card_body, 'Nothing up yet? Take it as failed.');
});

await test('the way out is raised once and left unanswered stops the asking', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST, SECOND]);
  const wayOut = await observationsOn(space, NEXT_LOOK);
  const [card] = wayOut;
  assert.equal(card?.template_id, EXIT);
  const lapsed = dayAfter(lastUsableDate(card), 1);
  assert.deepEqual(await cardsOn(space, lapsed, wayOut), []);
});

await test('two Not-yets past the longest stay are never taken as the plant coming up', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST, SECOND]);
  const wellPast = dayAfter(SECOND, longestStay + (longestStay - shortestStay));
  for (const day of [wellPast, dayAfter(wellPast, longestStay)]) {
    assert.deepEqual(await cardsOn(space, day), []);
    const [planting] = space.plantings;
    assert.ok(planting);
    assert.equal(standingOn(dill, planting, day).stageKey, 'sown');
  }
});

await test('sowing again starts the count over', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST, SECOND]);
  const [planting] = space.plantings;
  assert.ok(planting);
  const again = plantingAfterResowing(dill, planting, NEXT_LOOK);
  assert.equal(again.look_said_not_yet, undefined);
});
