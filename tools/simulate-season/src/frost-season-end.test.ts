import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema, lastUsableDate } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason, type SeasonResult } from './simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const RECORDED_FROST_NIGHT = '2027-10-24';

async function tomatoSeason(): Promise<SeasonResult> {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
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
  }
  const pickings = season.resolutions
    .filter((entry) => entry.family === 'harvest')
    .map((entry) => entry.releasedOn);
  assert.equal(pickings.at(-1), RECORDED_FROST_NIGHT);
});
