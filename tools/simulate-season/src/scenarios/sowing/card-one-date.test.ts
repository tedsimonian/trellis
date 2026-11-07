import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  type CalendarDay,
  dayAndShortMonth,
  forecastSchema,
  lastUsableDate,
  parseIsoDate,
  readForecast,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const A_DATE = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d+/u;

async function broccoliShoppingCards(
  today: CalendarDay,
): Promise<ReturnType<typeof runDay>['tasks']> {
  const [space] = await loadSpaceFiles(['fixtures/minneapolis-broccoli-alone.yaml']);
  assert.ok(space);
  const recording = readForecast(
    forecastSchema.parse(
      JSON.parse(
        await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
      ),
    ),
  );
  const { cell: climate } = await loadGuardedCell(space, today);
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(today, today) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks.filter((task) => task.template_id.startsWith('acquire.'));
}

await test('a shopping card before the last days of the sowing run states no date', async () => {
  const cards = await broccoliShoppingCards(calendarDay('2027-03-20'));
  assert.ok(cards.length > 0);
  for (const card of cards) {
    assert.doesNotMatch(card.card_body, A_DATE, card.card_body);
  }
});

await test('a shopping card in the last days of the sowing run gives only its needed-by date', async () => {
  const cards = await broccoliShoppingCards(calendarDay('2027-05-24'));
  assert.ok(cards.length > 0);
  for (const card of cards) {
    const neededBy = String(card.slot_values['needed_by']);
    assert.equal(neededBy, lastUsableDate(card));
    const stated = card.card_body.match(new RegExp(A_DATE, 'gu')) ?? [];
    assert.ok(
      stated.every((date) => date === dayAndShortMonth(neededBy, 'month_first')),
      card.card_body,
    );
  }
});
