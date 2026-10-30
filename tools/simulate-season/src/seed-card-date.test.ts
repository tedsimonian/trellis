import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from './simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const SETUP_DAY = calendarDay('2027-04-01');

await test('the seed card for lettuce in Minneapolis names the last sowing of the year', async () => {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const result = simulateSeason({
    spaces,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: SETUP_DAY,
    to: calendarDay('2027-04-05'),
  });
  const seedCards = result.resolutions
    .map((entry) => entry.task)
    .filter((task) => task.template_id.startsWith('acquire.seed.sowing_open'));
  assert.ok(seedCards.length > 0);
  for (const card of seedCards) {
    const lastDay = card.slot_values['needed_by'];
    assert.ok(lastDay !== undefined);
    assert.ok(String(lastDay) > '2027-06-30', `${card.id} says ${String(lastDay)}`);
  }
});
