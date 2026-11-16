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
  parseIsoDate,
  readForecast,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { plantingAfterLookSaidNotYet, plantingAfterResowing, runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const SOWN_ON = calendarDay('2027-05-01');
const DAYS_BETWEEN_LOOKS = 4;
const LOOKS = 'observe.confirm.germinated';
const EXIT = 'observe.exit.germinated';

const crops = indexCropsBySlug(await loadValidatedCrops());
const dill = (() => {
  const record = crops.get('dill');
  assert.ok(record);
  return record;
})();
const longestStay = dill.stages.find((stage) => stage.stage_key === 'sown')?.typical_duration_days
  ?.max;
assert.ok(longestStay !== undefined);

function dayAfter(day: CalendarDay, days: number): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), days));
}

const PAST_LONGEST = dayAfter(SOWN_ON, longestStay);
const BEFORE_LONGEST = dayAfter(SOWN_ON, longestStay - 1);

async function dillSown(): Promise<GardenSpace> {
  const [loaded] = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  assert.ok(loaded);
  return {
    ...loaded,
    plantings: loaded.plantings.map((planting) => ({
      ...planting,
      crop_slug: 'dill',
      status: 'active' as const,
      current_stage_key: 'sown' as const,
      stage_entered_on: SOWN_ON,
      started_on: SOWN_ON,
    })),
  };
}

async function spaceSaidNotYetOn(days: readonly CalendarDay[]): Promise<GardenSpace> {
  const space = await dillSown();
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

async function cardsOn(space: GardenSpace, today: CalendarDay): Promise<readonly string[]> {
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
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks.map((task) => task.template_id).filter((id) => id.startsWith('observe.'));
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

await test('a Not yet to the way out stops the asking', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST, SECOND, NEXT_LOOK]);
  assert.deepEqual(await cardsOn(space, dayAfter(NEXT_LOOK, DAYS_BETWEEN_LOOKS)), []);
});

await test('sowing again starts the count over', async () => {
  const space = await spaceSaidNotYetOn([PAST_LONGEST, SECOND]);
  const [planting] = space.plantings;
  assert.ok(planting);
  const again = plantingAfterResowing(dill, planting, NEXT_LOOK);
  assert.equal(again.look_said_not_yet, undefined);
});
