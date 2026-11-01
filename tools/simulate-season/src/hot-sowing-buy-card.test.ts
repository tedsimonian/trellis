import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  climateCellSchema,
  defaultUnitPreferences,
  forecastSchema,
  formatIsoDate,
  parseIsoDate,
  positiveInt,
  readForecast,
  type GardenSpace,
} from '@trellis/domain';
import { loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay, TOO_LATE_TEMPLATE_ID } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const PHOENIX_CELL = climateCellSchema.parse({
  cell_key: '33.45,-112.07',
  latitude: 33.45,
  longitude: -112.07,
  hardiness_zone: '9b',
  zone_source: 'derived',
  derived_hardiness_zone: '9b',
  mean_annual_extreme_min_c: -1.4,
  last_spring_frost: { p10_day_of_year: 4, p50_day_of_year: 28, p90_day_of_year: 55 },
  first_autumn_frost: { p10_day_of_year: 323, p50_day_of_year: 339, p90_day_of_year: 354 },
  growing_season_days: 311,
  soil_temp_10c_day_of_year: 1,
  source_note:
    'Derived from Open-Meteo era5_land daily minimum air temperature and 6 cm soil temperature at 33.45,-112.07 for 1995-01-01 to 2024-12-31, timezone America/Phoenix.',
  computed_at: '2026-10-30T12:00:00.000Z',
});

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
assert.ok(bed);
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
const phoenixBeans: GardenSpace = {
  ...bed,
  location: {
    ...bed.location,
    label: 'Phoenix, AZ',
    latitude: 33.45,
    longitude: -112.07,
    timezone: 'America/Phoenix',
    admin1: 'Arizona',
  },
  plantings: [
    {
      ...firstPlanting,
      crop_slug: 'bush-bean',
      cultivar: undefined,
      quantity: positiveInt(13),
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: calendarDay('2027-09-01'),
      started_on: undefined,
      last_watered_on: undefined,
    },
  ],
};
const recording = forecastSchema.parse(
  JSON.parse(
    await readFile(path.join(SEASON_FIXTURE_DIR, '33.45_-112.07_2027-09-01.json'), 'utf8'),
  ),
);
const forecast = readForecast(recording);
const crops = indexCropsBySlug(await loadValidatedCrops());
const units = defaultUnitPreferences('US');

function runDayFor(at: Date, toldTooLate: ReadonlySet<string>) {
  return runDay({
    at,
    today: calendarDay(formatIsoDate(at)),
    units,
    space: phoenixBeans,
    crops,
    climate: PHOENIX_CELL,
    forecast,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate,
    releasedThisWeek: 0,
  });
}

function plantingsToldIn(outcome: ReturnType<typeof runDay>): string[] {
  return outcome.tasks.flatMap((task) =>
    task.template_id === TOO_LATE_TEMPLATE_ID && task.planting_id !== null
      ? [task.planting_id]
      : [],
  );
}

function runFrom(first: string, last: string) {
  const toldTooLate = new Set<string>();
  const days: { day: string; outcome: ReturnType<typeof runDay> }[] = [];
  for (let at = parseIsoDate(first); formatIsoDate(at) <= last; at = addDays(at, 1)) {
    const outcome = runDayFor(at, toldTooLate);
    plantingsToldIn(outcome).forEach((id) => toldTooLate.add(id));
    days.push({ day: formatIsoDate(at), outcome });
  }
  return days;
}

function seedCards(days: ReturnType<typeof runFrom>) {
  return days.flatMap(({ day, outcome }) =>
    outcome.tasks
      .filter((task) => task.template_id.startsWith('acquire.seed'))
      .map((task) => ({ day, task })),
  );
}

void test('Phoenix autumn beans get no seed card once the heat covers what is left of the window', () => {
  const days = runFrom('2027-09-14', '2027-09-20');
  assert.deepEqual(seedCards(days), []);
  for (const { outcome } of days) {
    const reasons = outcome.held
      .filter((held) => held.family === 'acquire')
      .map((held) => held.reason);
    assert.equal(reasons.length, 1);
    assert.match(reasons[0] ?? '', /forecast high of .* is at or above/);
  }
});

void test('a window that closes beyond the forecast still gets its seed card', () => {
  assert.equal(seedCards(runFrom('2027-09-05', '2027-09-05')).length, 1);
});

void test('the next seed card is dated off the next opening and never says it is too late', () => {
  const cards = seedCards(runFrom('2027-09-21', '2028-02-24'));
  const [first] = cards;
  assert.ok(first);
  assert.equal(first.day, '2028-01-27');
  assert.equal(first.task.template_id, 'acquire.seed');
  assert.equal(formatIsoDate(first.task.window_end), '2028-02-25');
  assert.equal(
    cards.some(({ task }) => /last_day|sowing_open/.test(task.template_id)),
    false,
  );
});
