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

const BOUGHT_INSTEAD = 'acquire.plant.sowing_closed';

async function weekFrom(first: string, last: string): Promise<ReturnType<typeof simulateSeason>> {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const { cell: climate } = await loadGuardedCell(account, calendarDay(first));
  return simulateSeason({
    spaces,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: calendarDay(first),
    to: calendarDay(last),
  });
}

await test('a seed window that has closed falls back to bought plants and names the next chance', async () => {
  const result = await weekFrom('2027-04-12', '2027-04-14');
  const templates = result.resolutions.map((entry) => entry.task.template_id);
  assert.ok(templates.includes(BOUGHT_INSTEAD));
  const shut = result.held.flatMap((entry) =>
    entry.note?.kind === 'sowing_shut' ? [entry.note] : [],
  );
  assert.deepEqual(
    shut.map((note) => [note.shut_on, note.next_chance_on]),
    shut.map(() => ['2027-03-31', '2028-03-09']),
  );
  assert.ok(shut.length > 0);
});

await test('a seed window that is still open buys no plants', async () => {
  const result = await weekFrom('2027-03-10', '2027-03-12');
  const templates = result.resolutions.map((entry) => entry.task.template_id);
  assert.ok(!templates.includes(BOUGHT_INSTEAD));
});
