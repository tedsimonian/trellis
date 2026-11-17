import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AnswerRecord } from '../model/answer-log';
import type { AccountIds } from '../model/account-id-ledger';
import { resowingsFrom } from '../store/resown';
import { backFromTheAccount, towardTheAccount } from './account-ids';
import { arrivalsFrom } from './arrivals';
import { sendableOf, type SendingGround } from './outbox';

const phoneA: AccountIds = {
  'a-bed': { space: 'account-bed', containers: {}, plantings: { 'a-peas': 'account-peas' } },
};

const phoneB: AccountIds = {
  'b-bed': { space: 'account-bed', containers: {}, plantings: { 'b-peas': 'account-peas' } },
};

const groundOf = (accountIds: AccountIds): SendingGround => ({
  ids: towardTheAccount(accountIds),
  nameableSpaces: new Set(),
  nameablePlantings: new Set(),
  cardOf: () => null,
});

const sownAgainOnA: AnswerRecord = {
  answer: 'not-yet',
  taskId: 'a-bed:a-peas:check-emergence:2026-05-01',
  answeredOn: '2026-05-20' as AnswerRecord['answeredOn'],
  occurredAt: '2026-05-20T08:00:00.000Z',
  sowAgain: { spaceId: 'a-bed', plantingId: 'a-peas' },
};

function serverRowOf(record: AnswerRecord): unknown {
  return {
    ...sendableOf(record, groundOf(phoneA)),
    occurred_at: '2026-05-20 08:00:00+00:00',
  };
}

void test('a second phone sows again what the first phone sowed again', () => {
  const arrived = arrivalsFrom([serverRowOf(sownAgainOnA)], backFromTheAccount(phoneB));
  const [onA] = resowingsFrom([sownAgainOnA]);
  assert.deepEqual(resowingsFrom(arrived.answers), [
    { ...onA, spaceId: 'b-bed', plantingId: 'b-peas' },
  ]);
});

void test('a not-yet answer that sowed nothing again arrives sowing nothing again', () => {
  const waited: AnswerRecord = {
    answer: 'not-yet',
    taskId: sownAgainOnA.taskId,
    answeredOn: sownAgainOnA.answeredOn,
    occurredAt: sownAgainOnA.occurredAt,
  };
  const arrived = arrivalsFrom([serverRowOf(waited)], backFromTheAccount(phoneB));
  assert.equal(arrived.answers.length, 1);
  assert.deepEqual(resowingsFrom(arrived.answers), []);
});
