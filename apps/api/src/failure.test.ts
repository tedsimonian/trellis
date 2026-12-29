import assert from 'node:assert/strict';
import { test } from 'node:test';

import { spaceWriteSchema } from '@trellis/garden';

import { failureAnswer, WriteRefusedByDatabase } from './failure.js';

await test('a body the API cannot accept is refused for good', () => {
  const parsed = spaceWriteSchema.safeParse({ setting: 'orbit' });
  assert.equal(failureAnswer(parsed.error).status, 400);
  assert.equal(failureAnswer(new SyntaxError('Unexpected token')).status, 400);
  assert.equal(failureAnswer(new WriteRefusedByDatabase('no space')).status, 400);
});

await test('a store that is down is worth another try and leaks no cause', () => {
  const answer = failureAnswer(new Error('connect ECONNREFUSED 10.0.0.1'));
  assert.equal(answer.status, 500);
  assert.equal(answer.error.includes('10.0.0.1'), false);
});
