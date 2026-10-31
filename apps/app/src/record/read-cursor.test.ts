import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answerKey, withAnswersArrived, type AnswerLog } from '../model/answer-log';
import { backFromTheAccount } from './account-ids';
import { arrivalsFrom } from './arrivals';
import { cursorAfter, cursorFrom, readFromOf } from './read-cursor';

const NO_IDS = backFromTheAccount({});

function rowOf(task: string, occurredAt: string, receivedAt: string): unknown {
  return {
    task_key: task,
    occurred_at: occurredAt,
    answer: 'declined',
    answered_on: '2026-05-20',
    effective_on: null,
    source: null,
    last_of_it: null,
    every_day: null,
    card: null,
    sow_again: null,
    received_at: receivedAt,
  };
}

void test('the first read on a phone asks for every answer and sets the cursor to the latest', () => {
  assert.equal(readFromOf(cursorFrom(null)), null);
  const rows = [
    rowOf('a', '2026-05-20 08:00:00+00:00', '2026-05-20 08:00:01.5+00:00'),
    rowOf('b', '2026-05-21 08:00:00+00:00', '2026-05-21 08:00:02+00:00'),
  ];
  assert.equal(cursorAfter(null, rows), '2026-05-21T08:00:02.000Z');
});

void test('an incremental read starts a little before the cursor and never moves it back', () => {
  const cursor = '2026-05-21T08:00:02.000Z';
  assert.equal(readFromOf(cursor), '2026-05-21T07:50:02.000Z');
  assert.equal(cursorAfter(cursor, []), cursor);
  assert.equal(
    cursorAfter(cursor, [rowOf('a', '2026-05-20 08:00:00+00:00', '2026-05-20 08:00:01+00:00')]),
    cursor,
  );
  assert.equal(
    cursorAfter(cursor, [rowOf('c', '2026-05-22 08:00:00+00:00', '2026-05-22 09:00:00+00:00')]),
    '2026-05-22T09:00:00.000Z',
  );
});

void test('answers that share the cursor second arrive once when the read starts at the cursor', () => {
  const first = [
    rowOf('a', '2026-05-20T08:00:00.000Z', '2026-05-21 08:00:02+00:00'),
    rowOf('b', '2026-05-20T09:00:00.000Z', '2026-05-21 08:00:02+00:00'),
  ];
  const cursor = cursorAfter(null, first);
  const second = [...first, rowOf('c', '2026-05-20T10:00:00.000Z', '2026-05-21 08:00:02+00:00')];
  const planned = (): boolean => true;
  const log: AnswerLog = [...arrivalsFrom(first, NO_IDS, planned).answers];
  const merged = withAnswersArrived(log, arrivalsFrom(second, NO_IDS, planned).answers);
  assert.equal(cursorAfter(cursor, second), cursor);
  assert.deepEqual(merged.map((record) => record.taskId).sort(), ['a', 'b', 'c']);
  assert.equal(new Set(merged.map(answerKey)).size, 3);
});
