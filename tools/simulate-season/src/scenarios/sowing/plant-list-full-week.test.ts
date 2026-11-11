import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  forecastSchema,
  formatIsoDate,
  minutesAWeekForBand,
  parseIsoDate,
  readForecast,
  weeklyReleaseCap,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-04-01');

const DAYS_WALKED = 60;

const TEN_MINUTES = minutesAWeekForBand('ten_minutes');
assert.ok(TEN_MINUTES !== null);
const A_FULL_WEEK = weeklyReleaseCap(TEN_MINUTES);

const [alone] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
assert.ok(alone);
const boughtTomato = {
  ...alone,
  plantings: alone.plantings.map((planting) => ({ ...planting, source: 'seedling' as const })),
};
const recording = readForecast(
  forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  ),
);
const { cell: climate } = await loadGuardedCell(alone, FIRST_DAY);
const crops = indexCropsBySlug(await loadValidatedCrops());

function plantListOn(day: string) {
  const today = calendarDay(day);
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(alone),
    space: boughtTomato,
    crops,
    climate,
    forecast: recording,
    forecastReach: 'reaches_today',
    minutesAWeek: TEN_MINUTES,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: A_FULL_WEEK,
  });
  return outcome.tasks.find((task) => task.template_id.startsWith('acquire.plant'));
}

await test('a full week does not hold back the card to buy plants before their first day outside', () => {
  const days = Array.from({ length: DAYS_WALKED }, (_, index) =>
    formatIsoDate(addDays(parseIsoDate(FIRST_DAY), index)),
  );
  const first = days.map((day) => ({ day, card: plantListOn(day) })).find((one) => one.card);
  assert.ok(first?.card, 'the card to buy plants is released in a full week');
  assert.equal(first.card.template_id, 'acquire.plant');
  const neededBy = first.card.slot_values['needed_by'];
  assert.ok(typeof neededBy === 'string' && first.day <= neededBy);
});
