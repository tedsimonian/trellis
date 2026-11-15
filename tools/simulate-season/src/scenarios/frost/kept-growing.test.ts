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
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { settledSpace } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');
const RECORDED_FROST_NIGHT = calendarDay('2027-10-24');
const SECOND_ANSWERED_FROST_NIGHT = calendarDay('2027-10-25');
const SAID_STILL_GROWING_ON = calendarDay('2027-10-27');
const LATER_FROST_NIGHT = calendarDay('2027-10-30');
const AFTER_THE_LATER_FROST = calendarDay('2027-10-31');

async function tomatoSaidStillGrowing(laterFrost: boolean): Promise<Planting> {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
  const frostNights = new Set<CalendarDay>([SECOND_ANSWERED_FROST_NIGHT]);
  if (laterFrost) frostNights.add(LATER_FROST_NIGHT);
  const recordedFrost = recording.days.find((day) => day.date === RECORDED_FROST_NIGHT);
  assert.ok(recordedFrost);
  const days = recording.days.map((day) =>
    frostNights.has(day.date) ? { ...recordedFrost, date: day.date } : day,
  );
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  const crops = indexCropsBySlug(await loadValidatedCrops());
  const plantings = account.plantings.map((planting) => ({
    ...planting,
    status: 'active' as const,
    current_stage_key: 'fruiting' as const,
    stage_entered_on: calendarDay('2027-06-20'),
    started_on: calendarDay('2027-05-25'),
    kept_growing_on: SAID_STILL_GROWING_ON,
  }));
  const settled = settledSpace(
    { ...account, plantings },
    crops,
    { climate, weather: forecastDays(days), forecastFrom: FIRST_DAY, awaySince: null },
    AFTER_THE_LATER_FROST,
  );
  const [tomato] = settled.plantings;
  assert.ok(tomato);
  return tomato;
}

await test('a plant the gardener said was still growing is not ended again by the frosts before their answer', async () => {
  const tomato = await tomatoSaidStillGrowing(false);
  assert.equal(tomato.status, 'active');
});

await test('a plant the gardener said was still growing is ended by a later frost', async () => {
  const tomato = await tomatoSaidStillGrowing(true);
  assert.notEqual(tomato.status, 'active');
  assert.equal(tomato.ended_on, LATER_FROST_NIGHT);
});
