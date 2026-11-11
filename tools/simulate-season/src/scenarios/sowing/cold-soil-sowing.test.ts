import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  defaultUnitPreferences,
  forecastSchema,
  parseIsoDate,
  readForecast,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
assert.ok(bed);
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
const template: Planting = firstPlanting;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast(recording);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, FIRST_DAY);
const units = defaultUnitPreferences(bed.location.country);

function sowingHoldsOn(slug: string, today: ReturnType<typeof calendarDay>) {
  const space: GardenSpace = {
    ...bed,
    plantings: [
      {
        ...template,
        crop_slug: slug,
        status: 'planned',
        current_stage_key: 'sown',
        stage_entered_on: FIRST_DAY,
        raised_under_cover: false,
      },
    ],
  };
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units,
    space,
    crops,
    climate,
    forecast,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.held.filter((held) => held.family === 'sow.direct');
}

for (const slug of ['basil', 'sunflower']) {
  void test(`${slug} is held out of cold soil`, () => {
    const holds = sowingHoldsOn(slug, calendarDay('2027-04-20'));
    assert.equal(holds.length, 1);
    assert.match(holds[0]?.reason ?? '', /minimum for this crop/);
    assert.deepEqual(holds[0]?.note, { kind: 'sowing_waits_for_warmth' });
  });
}
