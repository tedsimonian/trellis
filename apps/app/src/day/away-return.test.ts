import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import type { Season } from '../model/season';
import {
  awayCheckIn,
  awayFor,
  checkInOwed,
  checkInShown,
  openingRecord,
} from '../store/away-record';
import { awayLine } from './copy';

const during = (grew: readonly string[], passed: number) => ({ grew, passed });

void test('a return says what grew and that nothing needs redoing', () => {
  assert.equal(
    awayLine({
      kind: 'nothing_ended',
      days: 10,
      while: during(['radish', 'spinach', 'lettuce'], 0),
    }),
    "You've been away 10 days. The radish, spinach and lettuce kept growing. Nothing needs redoing.",
  );
});

void test('a return does not tally the jobs that ran out', () => {
  assert.equal(
    awayLine({ kind: 'nothing_ended', days: 8, while: during(['radish'], 3) }),
    "You've been away 8 days. The radish kept growing.",
  );
});

void test('a loss still names what kept growing, and not that nothing needs redoing', () => {
  assert.equal(
    awayLine({
      kind: 'something_ended',
      days: 9,
      lost: { crops: ['basil'], on: '2026-05-10' as never, lastClearNight: null },
      while: during(['radish'], 0),
    }),
    "You've been away 9 days. The radish kept growing. The frost on May\u00A010 ended the basil.",
  );
});

const job = (id: string, lastDay: string) => ({
  id,
  window_end: new Date(Date.parse(`${lastDay}T00:00:00.000Z`) + 86_400_000),
});

void test('a job whose last day was the day the gardener last opened the app did not run out while away', () => {
  const openedOn = calendarDay('2026-05-01');
  const today = calendarDay('2026-05-10');
  const season = {
    spaces: [],
    crops: new Map(),
    days: [
      {
        date: openedOn,
        released: [job('seen', '2026-05-01'), job('missed', '2026-05-02')],
        withdrawn: [],
      },
    ],
  } as unknown as Season;
  const record = { openedOn: today, reported: { from: openedOn, on: today }, checkIn: null };
  assert.deepEqual(awayFor(season, record, today, []), {
    kind: 'nothing_ended',
    days: 9,
    while: { grew: [], passed: 1 },
  });
});

void test('a crop in two spaces is named by its space when one lived and one was lost', () => {
  const openedOn = calendarDay('2026-05-01');
  const today = calendarDay('2026-05-10');
  const basil = (id: string, container: string, status: string) => ({
    id,
    container_id: container,
    crop_slug: 'basil',
    status,
    started_on: '2026-04-20',
  });
  const season = {
    spaces: [
      {
        id: 'pot',
        name: 'the pot',
        exposure: 'indoor',
        plantings: [basil('p1', 'c1', 'active')],
      },
      {
        id: 'bed',
        name: 'the bed',
        exposure: 'indoor',
        plantings: [
          { ...basil('p2', 'c2', 'failed'), ended_on: '2026-05-05' },
          { ...basil('p3', 'c2', 'active'), crop_slug: 'radish' },
        ],
      },
    ],
    crops: new Map([
      ['basil', { common_name: 'Basil' }],
      ['radish', { common_name: 'Radish' }],
    ]),
    days: [],
  } as unknown as Season;
  const record = { openedOn: today, reported: { from: openedOn, on: today }, checkIn: null };
  const away = awayFor(season, record, today, []);
  assert.ok(away !== null);
  assert.equal(
    awayLine(away),
    "You've been away 9 days. The basil in the pot and radish kept growing. The frost on May\u00A05 ended the basil in the bed.",
  );
});

void test('a return names a planting the frost ended at harvest', () => {
  const openedOn = calendarDay('2026-05-01');
  const today = calendarDay('2026-05-10');
  const season = {
    spaces: [
      {
        id: 'bed',
        name: 'the bed',
        exposure: 'indoor',
        plantings: [
          {
            id: 'p1',
            container_id: 'c1',
            crop_slug: 'basil',
            status: 'harvested',
            started_on: '2026-04-20',
            ended_on: '2026-05-05',
          },
          {
            id: 'p2',
            container_id: 'c1',
            crop_slug: 'radish',
            status: 'harvested',
            started_on: '2026-04-20',
          },
        ],
      },
    ],
    crops: new Map([
      ['basil', { common_name: 'Basil' }],
      ['radish', { common_name: 'Radish' }],
    ]),
    days: [],
  } as unknown as Season;
  const record = { openedOn: today, reported: { from: openedOn, on: today }, checkIn: null };
  const away = awayFor(season, record, today, []);
  assert.ok(away !== null);
  assert.equal(awayLine(away), "You've been away 9 days. The frost on May\u00A05 ended the basil.");
});

void test('a check-in left unanswered is not offered again for a few days', () => {
  const shownOn = calendarDay('2026-05-10');
  const owed = {
    from: calendarDay('2026-04-20'),
    on: shownOn,
    latestFrom: calendarDay('2026-04-20'),
    shownOn,
  };
  const record = { openedOn: shownOn, reported: null, checkIn: owed };
  assert.equal(checkInOwed(record, shownOn), true);
  assert.equal(checkInOwed(record, calendarDay('2026-05-11')), false);
  assert.equal(checkInOwed(record, calendarDay('2026-05-12')), false);
  assert.equal(checkInOwed(record, calendarDay('2026-05-13')), true);
});

void test('showing the check-in marks the day it was shown', () => {
  const on = calendarDay('2026-05-10');
  const owed = { from: on, on, latestFrom: on, shownOn: null };
  const shown = checkInShown({ openedOn: on, reported: null, checkIn: owed }, on);
  assert.equal(shown.checkIn?.shownOn, on);
});

function seasonWhereFrostEnded(ending: object = {}): Season {
  return {
    spaces: [
      {
        id: 'bed',
        name: 'the bed',
        exposure: 'indoor',
        plantings: [
          {
            id: 'p1',
            container_id: 'c1',
            crop_slug: 'basil',
            status: 'harvested',
            started_on: '2026-04-20',
            ended_on: '2026-05-05',
            ...ending,
          },
        ],
      },
    ],
    crops: new Map([['basil', { common_name: 'Basil' }]]),
    days: [],
  } as unknown as Season;
}

void test('a trip of 7 days is owed a check-in only when a plant ended', () => {
  const from = calendarDay('2026-05-01');
  const today = calendarDay('2026-05-10');
  const owed = openingRecord({ openedOn: from, reported: null, checkIn: null }, today);
  assert.notEqual(owed.checkIn, null);
  assert.equal(awayCheckIn(seasonWhereFrostEnded(), owed, today)?.days, 9);
  const quiet = { spaces: [], crops: new Map(), days: [] } as unknown as Season;
  assert.equal(awayCheckIn(quiet, owed, today), null);
});

void test('a trip of 7 days is owed a check-in when the frost ending awaits an answer', () => {
  const from = calendarDay('2026-05-01');
  const today = calendarDay('2026-05-10');
  const owed = openingRecord({ openedOn: from, reported: null, checkIn: null }, today);
  const awaiting = seasonWhereFrostEnded({
    ending_awaits_answer: true,
    last_clear_night: '2026-05-04',
  });
  assert.equal(awayCheckIn(awaiting, owed, today)?.days, 9);
});
