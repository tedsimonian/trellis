import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  type CalendarDay,
  dayAndShortMonth,
  lastUsableDate,
  parseIsoDate,
  readForecast,
} from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const A_DATE = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d+/u;

async function broccoliShoppingCards(
  today: CalendarDay,
): Promise<ReturnType<typeof runDay>['tasks']> {
  const space = await loadSpaceFile('fixtures/minneapolis-broccoli-alone.yaml');
  const recording = readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
  const climate = await loadClimate(space, today);
  const outcome = runDay({
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops: await loadCropIndex(),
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
