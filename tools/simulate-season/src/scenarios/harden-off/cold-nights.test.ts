import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  type CalendarDay,
  type ForecastDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  plantingSchema,
  readForecast,
  type TaskCandidate,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { replaySeason } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(account);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-03-01'));

const COLD_NIGHT_C = 5;
const WARM_NIGHT_C = 15;

function nights(lowOn: (date: string) => number): ForecastDay[] {
  return recording.days.map((day) =>
    forecastDaySchema.parse({
      ...day,
      temperature_min_c: lowOn(day.date),
      temperature_max_c: 24,
      frost_probability: 0,
      frost_band: 'none',
    }),
  );
}

function cardsFrom(
  days: readonly ForecastDay[],
  from: CalendarDay,
  change: object,
): readonly (TaskCandidate & { readonly on: string })[] {
  const tomato = plantingSchema.parse({
    id: 'tomato',
    container_id: 'grow-bags',
    crop_slug: 'cherry-tomato',
    quantity: 3,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-05-01',
    started_on: '2027-04-20',
    raised_under_cover: true,
    ...change,
  });
  const space: GardenSpace = { ...account, plantings: [tomato] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: [...days] }),
    from,
  });
  return season.days
    .flatMap((day) => day.released.map((candidate) => ({ ...candidate, on: day.date })))
    .filter((card) => card.family === 'harden_off');
}

const FIRST_OVERNIGHT = { hardening_off_days_done: 12, last_hardened_off_on: '2027-05-11' };

const MID_RUN = { hardening_off_days_done: 9, last_hardened_off_on: '2027-05-11' };

await test('a night out is not asked on a cold night above freezing', () => {
  const warm = cardsFrom(
    nights(() => WARM_NIGHT_C),
    calendarDay('2027-05-12'),
    FIRST_OVERNIGHT,
  );
  assert.equal(warm[0]?.template_id, 'harden_off.overnight');
  const cold = cardsFrom(
    nights(() => COLD_NIGHT_C),
    calendarDay('2027-05-12'),
    FIRST_OVERNIGHT,
  );
  assert.deepEqual(
    cold.filter((card) => card.template_id.startsWith('harden_off.overnight')),
    [],
  );
});

await test('the day plants go in the ground moves past the cold nights the forecast shows', () => {
  const coldSpell = new Set(['2027-05-15', '2027-05-16']);
  const promised = (lowOn: (date: string) => number): unknown =>
    cardsFrom(nights(lowOn), calendarDay('2027-05-12'), MID_RUN)[0]?.slot_values[
      'planting_out_date'
    ];
  const warm = promised(() => WARM_NIGHT_C);
  const cold = promised((date) => (coldSpell.has(date) ? COLD_NIGHT_C : WARM_NIGHT_C));
  assert.equal(warm, '2027-05-17');
  assert.equal(cold, '2027-05-19');
});
