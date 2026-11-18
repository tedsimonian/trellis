import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  defaultUnitPreferences,
  parseIsoDate,
  readForecast,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { loadSpaceFile } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const FIRST_DAY = calendarDay('2027-03-01');

const bed = await loadSpaceFile('fixtures/minneapolis-succession-bed.yaml');
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
const template: Planting = firstPlanting;
const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
const forecast = readForecast(recording);
const crops = await loadCropIndex();
const climate = await loadClimate(bed, FIRST_DAY);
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
