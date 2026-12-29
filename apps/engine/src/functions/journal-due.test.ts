import assert from 'node:assert/strict';
import { test } from 'node:test';

import { climateCellKey } from '@trellis/climate/pure';
import { calendarDay } from '@trellis/domain';

import { pagesDueAt } from './journal-due.js';
import type { JournalGarden } from './journal-store.js';

const MINNEAPOLIS = { latitude: 44.98, longitude: -93.26 };

const CHECKED_AT_SIX_IN_THE_MORNING: JournalGarden = {
  person_id: 'person',
  timezone: 'America/Chicago',
  ...MINNEAPOLIS,
  page_date: calendarDay('2027-04-20'),
  checked_at: new Date('2027-04-20T11:00:00Z'),
  checked_place: climateCellKey(MINNEAPOLIS.latitude, MINNEAPOLIS.longitude),
  changed_at: new Date('2027-04-19T12:00:00Z'),
};

const NOON = '2027-04-20T17:00:00Z';

function isDue(garden: JournalGarden, at: string): boolean {
  return pagesDueAt([garden], new Date(at)).length === 1;
}

void test('a page is written for the gardener’s own day, not the server’s', () => {
  const afterMidnightInUtcOnly = new Date('2027-04-21T02:00:00Z');
  const noPageYet = { ...CHECKED_AT_SIX_IN_THE_MORNING, page_date: null, checked_at: null };
  assert.deepEqual(pagesDueAt([noPageYet], afterMidnightInUtcOnly), [
    { personId: 'person', today: '2027-04-20' },
  ]);
});

void test('a page checked since the last check hour is left alone', () => {
  assert.equal(isDue(CHECKED_AT_SIX_IN_THE_MORNING, NOON), false);
});

void test('the afternoon forecast is read before the night', () => {
  assert.equal(isDue(CHECKED_AT_SIX_IN_THE_MORNING, '2027-04-20T20:00:00Z'), true);
});

void test('a new day gets its own page', () => {
  assert.equal(isDue(CHECKED_AT_SIX_IN_THE_MORNING, '2027-04-21T05:00:00Z'), true);
});

void test('a page is tried again after a forecast that did not answer', () => {
  assert.equal(isDue({ ...CHECKED_AT_SIX_IN_THE_MORNING, checked_at: null }, NOON), true);
});

void test('a new plant, a new answer or a new place brings the page up to date', () => {
  const changed = {
    ...CHECKED_AT_SIX_IN_THE_MORNING,
    changed_at: new Date('2027-04-20T16:30:00Z'),
  };
  const moved = { ...CHECKED_AT_SIX_IN_THE_MORNING, latitude: 35.14, longitude: -111.67 };
  assert.equal(isDue(changed, NOON), true);
  assert.equal(isDue(moved, NOON), true);
});
