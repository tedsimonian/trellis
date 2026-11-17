import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, positiveInt, type TimeInvestment } from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import { quietlyRebuilt } from './replan';
import { accountTimeToAdopt, withInvestment } from './retimed';

const TODAY = calendarDay('2026-08-18');
const TEN_MINUTES: TimeInvestment = { amount: positiveInt(10), unit: 'minute', period: 'week' };
const THREE_HOURS: TimeInvestment = { amount: positiveInt(3), unit: 'hour', period: 'week' };

function plannedAt(investment: TimeInvestment): typeof SEEDED_SEASON {
  const wire = withInvestment(SEEDED_SEASON, investment);
  return quietlyRebuilt({
    wire,
    spaces: wire.spaces,
    crops: new Map(Object.entries(wire.crops)),
    forecast: wire.forecast,
    today: TODAY,
    answered: new Set<string>(),
    sensorDays: [],
  });
}

void test('a new time investment is what the season holds afterwards', () => {
  assert.deepEqual(plannedAt(THREE_HOURS).timeInvestment, THREE_HOURS);
});

void test('the same time investment leaves the season as it was', () => {
  const retimed = withInvestment(SEEDED_SEASON, TEN_MINUTES);
  assert.equal(withInvestment(retimed, { ...TEN_MINUTES }), retimed);
});

void test('a different time investment plans the days afresh', () => {
  const less = plannedAt(TEN_MINUTES);
  const more = plannedAt(THREE_HOURS);
  assert.notDeepEqual(more.days, less.days);
});

void test('going back to the first time investment gives the first plan again', () => {
  const less = plannedAt(TEN_MINUTES);
  const back = quietlyRebuilt({
    wire: withInvestment(plannedAt(THREE_HOURS), TEN_MINUTES),
    spaces: less.spaces,
    crops: new Map(Object.entries(less.crops)),
    forecast: less.forecast,
    today: TODAY,
    answered: new Set<string>(),
    sensorDays: [],
  });
  assert.deepEqual(back.days, less.days);
});

void test('at launch the season takes the time an account with a garden holds', async () => {
  const phone = plannedAt(TEN_MINUTES);
  const adopted = await accountTimeToAdopt({
    holdsGarden: () => Promise.resolve(true),
    readTime: () => Promise.resolve(THREE_HOURS),
  });
  assert.deepEqual(adopted, THREE_HOURS);
  const retimed = quietlyRebuilt({
    wire: withInvestment(phone, THREE_HOURS),
    spaces: phone.spaces,
    crops: new Map(Object.entries(phone.crops)),
    forecast: phone.forecast,
    today: TODAY,
    answered: new Set<string>(),
    sensorDays: [],
  });
  assert.deepEqual(retimed.timeInvestment, THREE_HOURS);
  assert.deepEqual(retimed.days, plannedAt(THREE_HOURS).days);
});

void test('at launch an account with no garden yet leaves the setup time alone', async () => {
  let read = false;
  const adopted = await accountTimeToAdopt({
    holdsGarden: () => Promise.resolve(false),
    readTime: () => {
      read = true;
      return Promise.resolve(TEN_MINUTES);
    },
  });
  assert.equal(adopted, null);
  assert.equal(read, false);
});
