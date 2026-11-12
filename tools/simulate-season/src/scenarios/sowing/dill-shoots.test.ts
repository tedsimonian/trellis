import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  differenceInDays,
  forecastSchema,
  parseIsoDate,
  readForecast,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { replaySeason, runDay, sowAgainOffered } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const SOWN_ON = calendarDay('2027-05-01');

async function dillSown() {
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

async function cardsOn(day: string): Promise<readonly string[]> {
  const space = await dillSown();
  const today = calendarDay(day);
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
    crops: indexCropsBySlug(await loadValidatedCrops()),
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

await test('sown dill is not asked about shoots before its shortest germination', async () => {
  assert.deepEqual(await cardsOn('2027-05-05'), []);
});

await test('sown dill is asked whether shoots are up once germination can have finished', async () => {
  assert.deepEqual(await cardsOn('2027-05-10'), ['observe.confirm.germinated']);
});

async function daysTheDillIsTakenAsUp(): Promise<readonly string[]> {
  const space = await dillSown();
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
  const season = replaySeason({
    spaces: [space],
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate: (await loadGuardedCell(space, SOWN_ON)).cell,
    forecast: recording,
    from: SOWN_ON,
  });
  return season.days
    .filter((day) => day.released.some((card) => card.template_id === 'observe.assumed.germinated'))
    .map((day) => day.date);
}

await test('unanswered sown dill is told once it is taken as up, after its longest stay and one window', async () => {
  assert.deepEqual(await daysTheDillIsTakenAsUp(), ['2027-06-05']);
});

await test('dill taken as up on its notice day is offered a second sowing when the gardener says not yet', async () => {
  const space = await dillSown();
  const [dill] = space.plantings;
  assert.ok(dill);
  const crop = indexCropsBySlug(await loadValidatedCrops()).get('dill');
  assert.ok(crop);
  const noticeDay = calendarDay('2027-06-05');
  assert.ok(
    sowAgainOffered({
      crop,
      planting: dill,
      climate: (await loadGuardedCell(space, noticeDay)).cell,
      place: space,
      containers: space.containers,
      on: noticeDay,
    }),
  );
});

async function firstHarvestDaysAfterSowing(): Promise<number> {
  const space = await dillSown();
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const season = simulateSeason({
    spaces: [space],
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate: (await loadGuardedCell(space, SOWN_ON)).cell,
    recording,
    units: unitPreferencesFrom(space),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: SOWN_ON,
  });
  const firstHarvest = season.resolutions.find((entry) => entry.family === 'harvest');
  assert.ok(firstHarvest);
  return differenceInDays(parseIsoDate(SOWN_ON), parseIsoDate(firstHarvest.releasedOn));
}

await test('dill answered as soon as it is asked is first harvested 6 to 8 weeks after sowing', async () => {
  const days = await firstHarvestDaysAfterSowing();
  assert.ok(days >= 42 && days <= 56, `first harvest ${String(days)} days after sowing`);
});
