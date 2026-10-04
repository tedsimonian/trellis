import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema, type Forecast } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from './simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const LAST_DAY = calendarDay('2027-05-10');

type Spaces = Awaited<ReturnType<typeof loadSpaceFiles>>;

function forgetRoutes(spaces: Spaces): Spaces {
  return JSON.parse(JSON.stringify(spaces), (key: string, value: unknown) =>
    key === 'raised_under_cover' ? undefined : value,
  ) as Spaces;
}

async function recordedSeason(frozen: boolean): Promise<Forecast> {
  const raw = JSON.parse(
    await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
  ) as { days: Record<string, unknown>[] };
  const days = frozen
    ? raw.days.map((day) => ({ ...day, temperature_min_c: -9, temperature_max_c: -2 }))
    : raw.days;
  return forecastSchema.parse({ ...raw, days });
}

async function releasedByFamily(
  fixture: string,
  options: { readonly frozen: boolean; readonly forgetRoutes: boolean },
): Promise<Readonly<Record<string, number>>> {
  const loaded = await loadSpaceFiles([fixture]);
  const [account] = loaded;
  assert.ok(account);
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const result = simulateSeason({
    spaces: options.forgetRoutes ? forgetRoutes(loaded) : loaded,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording: await recordedSeason(options.frozen),
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: LAST_DAY,
  });
  const counts: Record<string, number> = {};
  for (const entry of result.resolutions) {
    counts[entry.family] = (counts[entry.family] ?? 0) + 1;
  }
  return counts;
}

await test('no outdoor watering card on days that never rise above freezing', async () => {
  const open = await releasedByFamily('fixtures/minneapolis-direct-sown.yaml', {
    frozen: false,
    forgetRoutes: false,
  });
  assert.ok((open['water.outdoor'] ?? 0) > 0);
  const frozen = await releasedByFamily('fixtures/minneapolis-direct-sown.yaml', {
    frozen: true,
    forgetRoutes: false,
  });
  assert.equal(frozen['water.outdoor'] ?? 0, 0);
});

await test('a planting with no chosen route is sown by the advised route', async () => {
  const chosen = await releasedByFamily('fixtures/minneapolis-nine-crop-bed.yaml', {
    frozen: false,
    forgetRoutes: false,
  });
  const unchosen = await releasedByFamily('fixtures/minneapolis-nine-crop-bed.yaml', {
    frozen: false,
    forgetRoutes: true,
  });
  assert.equal(unchosen['sow.indoor'], chosen['sow.indoor']);
  assert.equal(unchosen['sow.direct'], chosen['sow.direct']);
});
