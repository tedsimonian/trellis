import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  minutesAWeekForTimeBudgetChoice,
  parseIsoDate,
  readForecast,
  weeklyJobAllowance,
} from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay, synthesise } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const A_WEEK_AFTER_PLANTING_OUT = calendarDay('2027-05-20');

const TEN_MINUTES = minutesAWeekForTimeBudgetChoice('ten_minutes');
assert.ok(TEN_MINUTES !== null);
const WEEKLY_CAP = weeklyJobAllowance(TEN_MINUTES);

const alone = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
const plantedOutTomato = {
  ...alone,
  plantings: alone.plantings.map((planting) => ({
    ...planting,
    status: 'active' as const,
    current_stage_key: 'vegetative' as const,
    started_on: calendarDay('2027-03-15'),
    stage_entered_on: calendarDay('2027-05-13'),
  })),
};
const recording = readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
const climate = await loadClimate(alone, A_WEEK_AFTER_PLANTING_OUT);
const crops = await loadCropIndex();

function outcomeWith(releasedThisWeek: number) {
  return runDay({
    at: parseIsoDate(A_WEEK_AFTER_PLANTING_OUT),
    today: A_WEEK_AFTER_PLANTING_OUT,
    units: unitPreferencesFrom(alone),
    space: plantedOutTomato,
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
    releasedThisWeek,
  });
}

function templatesReleasedWith(releasedThisWeek: number): readonly string[] {
  return outcomeWith(releasedThisWeek).tasks.map((task) => task.template_id);
}

const isGetAStake = (templateId: string) => templateId.startsWith('acquire.support');
const isPutAStakeIn = (templateId: string) => templateId.startsWith('support.');

await test('a stake is asked for before it is put in, while the week has room', () => {
  const released = templatesReleasedWith(0);
  assert.ok(released.some(isGetAStake));
  assert.ok(released.some(isPutAStakeIn));
});

await test('the card to get a stake takes the last slot of the week before the stake goes in', () => {
  const released = templatesReleasedWith(WEEKLY_CAP - 1);
  assert.ok(released.some(isGetAStake));
  assert.ok(!released.some(isPutAStakeIn));
});

await test('neither stake card comes once the week is full', () => {
  const released = templatesReleasedWith(WEEKLY_CAP);
  assert.ok(!released.some(isGetAStake));
  assert.ok(!released.some(isPutAStakeIn));
});

await test('the stake card for a plant already in the ground says to put it in now', () => {
  const card = outcomeWith(0).tasks.find((task) => isGetAStake(task.template_id));
  assert.ok(card);
  assert.match(card.card_body, /Put it in now,/);
});

await test('a stake card saved before it said when to put the stake in still shows', () => {
  const card = outcomeWith(0).released.find((candidate) => isGetAStake(candidate.template_id));
  assert.ok(card);
  const stored = Object.fromEntries(
    Object.entries(card.slot_values).filter(([name]) => name !== 'put_in_when'),
  );
  const task = synthesise(
    { ...card, slot_values: stored },
    parseIsoDate(A_WEEK_AFTER_PLANTING_OUT),
    { units: unitPreferencesFrom(alone), dateOrder: 'month_first' },
  );
  assert.match(task.card_body, /Put it in when you plant,/);
});
