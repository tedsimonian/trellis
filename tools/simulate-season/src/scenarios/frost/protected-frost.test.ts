import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  type CalendarDay,
  forecastDays,
  forecastSchema,
  type Planting,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import {
  plantingAfterFrostCheck,
  plantingAfterFrostProtection,
  settledSpace,
} from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const RECORDED_FROST_NIGHT = calendarDay('2027-10-24');
const COVERED_NIGHT = calendarDay('2027-10-20');
const AFTER_THE_FROST = calendarDay('2027-10-27');
const SPRING_NIGHT = calendarDay('2027-04-20');

const FIXTURE = 'fixtures/minneapolis-cherry-tomato-alone.yaml';

async function minneapolis() {
  const spaces = await loadSpaceFiles([FIXTURE]);
  const [account] = spaces;
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const crops = indexCropsBySlug(await loadValidatedCrops());
  return { spaces, account, recording, climate, crops };
}

function tomatoWith(plantings: readonly Planting[], patch: Partial<Planting>): Planting[] {
  return plantings.map((planting) => ({
    ...planting,
    status: 'active' as const,
    current_stage_key: 'fruiting' as const,
    stage_entered_on: calendarDay('2027-06-20'),
    started_on: calendarDay('2027-05-25'),
    ...patch,
  }));
}

async function settledTomato(patch: Partial<Planting>) {
  const { account, recording, climate, crops } = await minneapolis();
  const settled = settledSpace(
    { ...account, plantings: tomatoWith(account.plantings, patch) },
    crops,
    {
      climate,
      weather: forecastDays(recording.days),
      forecastFrom: FIRST_DAY,
      awaySince: null,
    },
    AFTER_THE_FROST,
  );
  const [tomato] = settled.plantings;
  assert.ok(tomato);
  return tomato;
}

await test('a night the gardener protected the plant does not end it', async () => {
  const unprotected = await settledTomato({});
  assert.notEqual(unprotected.status, 'active');
  assert.equal(unprotected.ended_on, RECORDED_FROST_NIGHT);

  const protectedOnTheFrost = await settledTomato({ frost_nights_kept: [RECORDED_FROST_NIGHT] });
  assert.notEqual(protectedOnTheFrost.ended_on, RECORDED_FROST_NIGHT);
});

await test('a bring-in is trusted, and a cover is kept until the gardener says how the plant came through', async () => {
  const { account, climate } = await minneapolis();
  const [tomato] = tomatoWith(account.plantings, {});
  assert.ok(tomato);

  const broughtIn = plantingAfterFrostProtection(climate, tomato, 'brought_in', COVERED_NIGHT);
  assert.deepEqual(broughtIn.frost_nights_kept, [COVERED_NIGHT]);
  assert.equal(broughtIn.frost_cover_unchecked, undefined);

  const covered = plantingAfterFrostProtection(climate, tomato, 'covered', COVERED_NIGHT);
  assert.deepEqual(covered.frost_nights_kept, [COVERED_NIGHT]);
  assert.deepEqual(covered.frost_cover_unchecked, [COVERED_NIGHT]);

  const checked = plantingAfterFrostCheck(covered, calendarDay('2027-10-21'));
  assert.deepEqual(checked.frost_nights_kept, [COVERED_NIGHT]);
  assert.deepEqual(checked.frost_cover_unchecked, []);

  const stillTonight = plantingAfterFrostCheck(covered, COVERED_NIGHT);
  assert.deepEqual(stillTonight.frost_cover_unchecked, [COVERED_NIGHT]);
});

await test('a spring cover is not kept, because only the autumn ends a plant', async () => {
  const { account, climate } = await minneapolis();
  const [tomato] = tomatoWith(account.plantings, {});
  assert.ok(tomato);
  assert.equal(plantingAfterFrostProtection(climate, tomato, 'covered', SPRING_NIGHT), tomato);
});

function askedOn(
  season: Awaited<ReturnType<typeof simulateSeason>>,
  template: string,
): readonly CalendarDay[] {
  return season.resolutions
    .filter((entry) => entry.task.template_id === template)
    .map((entry) => entry.releasedOn);
}

await test('the morning after a cover the app asks if the plant came through, and stops once it has been said', async () => {
  const { spaces, account, recording, climate, crops } = await minneapolis();
  const asked = async (patch: Partial<Planting>) =>
    simulateSeason({
      spaces: [{ ...account, plantings: tomatoWith(account.plantings, patch) }, ...spaces.slice(1)],
      crops,
      climate,
      recording,
      units: unitPreferencesFrom(account),
      timeBudget: null,
      behaviour: 'diligent',
      seed: 'trellis',
    });

  const covered = await asked({
    frost_nights_kept: [COVERED_NIGHT],
    frost_cover_unchecked: [COVERED_NIGHT],
  });
  const days = askedOn(covered, 'observe.confirm.frost_check');
  assert.ok(days.length > 0);
  assert.ok(days.every((day) => day > COVERED_NIGHT && day <= '2027-10-23'));
  const [question] = covered.resolutions.filter(
    (entry) => entry.task.template_id === 'observe.confirm.frost_check',
  );
  assert.equal(question?.task.headline, 'Did the cherry tomato come through the frost?');

  const answered = await asked({ frost_nights_kept: [COVERED_NIGHT], frost_cover_unchecked: [] });
  assert.deepEqual(askedOn(answered, 'observe.confirm.frost_check'), []);
});

await test('a cover card names only the plants that need covering, not a hardy one in the same bed', async () => {
  const { spaces, account, recording, climate, crops } = await minneapolis();
  const [tomato] = tomatoWith(account.plantings, {});
  assert.ok(tomato);
  const kale: Planting = {
    ...tomato,
    id: 'planting-kale',
    crop_slug: 'kale',
    current_stage_key: 'vegetative',
  };
  const season = await simulateSeason({
    spaces: [{ ...account, plantings: [tomato, kale] }, ...spaces.slice(1)],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
  });
  const covers = season.resolutions.filter(
    (entry) => entry.task.template_id === 'frost.protect.cover',
  );
  assert.ok(covers.length > 0);
  for (const cover of covers) {
    assert.equal(cover.task.slot_values['planting_ids'], tomato.id);
  }
});
