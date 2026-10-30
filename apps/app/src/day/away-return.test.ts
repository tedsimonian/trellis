import assert from 'node:assert/strict';
import { test } from 'node:test';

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

void test('a return counts the jobs that ran out, without blame', () => {
  assert.equal(
    awayLine({ kind: 'nothing_ended', days: 8, while: during(['radish'], 1) }),
    "You've been away 8 days. The radish kept growing. One job ran out while you were away.",
  );
  assert.equal(
    awayLine({ kind: 'nothing_ended', days: 8, while: during([], 3) }),
    "You've been away 8 days. Three jobs ran out while you were away.",
  );
});

void test('a loss is not followed by nothing needs redoing', () => {
  const line = awayLine({
    kind: 'something_ended',
    days: 9,
    lost: { crops: ['basil'], on: '2026-05-10' as never, lastClearNight: null },
    while: during(['radish'], 0),
  });
  assert.equal(line.includes('Nothing needs redoing'), false);
  assert.equal(line.includes('kept growing'), false);
});
