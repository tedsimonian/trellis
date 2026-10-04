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

const BOUGHT_INSTEAD_WHILE_THE_RUN_STANDS = 'acquire.plant.sowing_closed.run_open';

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

function templatesOf(result: ReturnType<typeof simulateSeason>): readonly string[] {
  return result.resolutions.map((entry) => entry.task.template_id);
}

function shutNotesOf(result: ReturnType<typeof simulateSeason>): readonly (readonly string[])[] {
  return result.held.flatMap((entry) =>
    entry.note?.kind === 'sowing_shut'
      ? [[entry.note.shut_on, entry.note.next_chance_on ?? '']]
      : [],
  );
}

await test('a seed window that has closed falls back to bought plants and names no next chance', async () => {
  const result = await weekFrom('2027-04-01', '2027-04-03');
  assert.ok(templatesOf(result).includes(BOUGHT_INSTEAD));
  assert.deepEqual(shutNotesOf(result), []);
});

await test('bought plants after the hardening run opens start the run the day they arrive', async () => {
  const result = await weekFrom('2027-06-25', '2027-06-27');
  assert.ok(templatesOf(result).includes(BOUGHT_INSTEAD_WHILE_THE_RUN_STANDS));
  assert.ok(!templatesOf(result).includes(BOUGHT_INSTEAD));
});

await test('once bought plants are too late too, the next chance to sow is named', async () => {
  const result = await weekFrom('2027-10-10', '2027-10-12');
  assert.ok(!templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD)));
  const shut = shutNotesOf(result);
  assert.ok(shut.length > 0);
  assert.deepEqual(
    shut,
    shut.map(() => ['2027-03-31', '2028-03-09']),
  );
});

await test('a seed window that is still open buys no plants', async () => {
  const result = await weekFrom('2027-03-10', '2027-03-12');
  assert.ok(!templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD)));
});
