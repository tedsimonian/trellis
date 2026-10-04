import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  forecastDays,
  forecastSchema,
  lastUsableDate,
  plantingSchema,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { firstAutumnFrostNight } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason, type SeasonResult } from './simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const RECORDED_FROST_NIGHT = '2027-10-24';

type Spaces = Awaited<ReturnType<typeof loadSpaceFiles>>;

async function tomatoSeason(
  planted: (spaces: Spaces) => Spaces = (spaces) => spaces,
): Promise<SeasonResult> {
  const spaces = planted(await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']));
  const [account] = spaces;
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  return simulateSeason({
    spaces,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
  });
}

await test('a tender plant is picked until the recorded frost and asked for everything before it', async () => {
  const season = await tomatoSeason();
  const lastPickings = season.resolutions.filter(
    (entry) => entry.task.template_id === 'frost.protect.last_picking',
  );
  assert.ok(lastPickings.length > 0);
  for (const entry of lastPickings) {
    assert.equal(lastUsableDate(entry.task), RECORDED_FROST_NIGHT);
    assert.doesNotMatch(entry.task.card_body, /\bthe your\b/);
  }
  const pickings = season.resolutions
    .filter((entry) => entry.family === 'harvest')
    .map((entry) => entry.releasedOn);
  assert.equal(pickings.at(-1), RECORDED_FROST_NIGHT);
});

function withLettuceBesideTheTomato([bed, ...rest]: Spaces): Spaces {
  const lettuced = {
    ...bed,
    plantings: [
      ...bed.plantings,
      plantingSchema.parse({
        id: 'planting-lettuce',
        container_id: 'tomato-bed',
        crop_slug: 'lettuce',
        quantity: 6,
        source: 'seed',
        status: 'active',
        current_stage_key: 'vegetative',
        stage_entered_on: '2027-10-15',
        started_on: '2027-09-15',
      }),
    ],
  };
  return [lettuced, ...rest];
}

await test('a bed with something else to cover still gets its cover card on the last-picking night', async () => {
  const season = await tomatoSeason(withLettuceBesideTheTomato);
  const onTheFrost = season.resolutions.filter(
    (entry) =>
      entry.family === 'frost.protect' && lastUsableDate(entry.task) === RECORDED_FROST_NIGHT,
  );
  const lettuceCover = onTheFrost.filter(
    (entry) =>
      entry.task.template_id === 'frost.protect.cover' &&
      entry.task.planting_id === 'planting-lettuce',
  );
  assert.ok(lettuceCover.length > 0);
  assert.ok(onTheFrost.some((entry) => entry.task.template_id === 'frost.protect.last_picking'));
});

await test('a tender plant ends after the last clear night when the unanswered nights run past the average', async () => {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const unheard = (from: string, to: string) =>
    forecastDays(recording.days.filter((day) => day.date < from || day.date > to));

  const away = firstAutumnFrostNight(climate, unheard('2027-10-10', '2027-11-05'), 2027);
  assert.equal(away.lastClearNight, '2027-10-09');
  assert.ok(away.night < '2027-11-06');

  const silent = forecastDays(
    recording.days.map((day) =>
      day.date === '2027-10-20'
        ? { ...day, frost_band: null, frost_probability: null, frost_member_count: 0 as const }
        : day,
    ),
  );
  assert.deepEqual(firstAutumnFrostNight(climate, silent, 2027), {
    night: RECORDED_FROST_NIGHT,
    lastClearNight: null,
  });

  const early = firstAutumnFrostNight(climate, unheard('2027-09-20', '2027-10-05'), 2027);
  assert.deepEqual(early, { night: RECORDED_FROST_NIGHT, lastClearNight: null });
});
