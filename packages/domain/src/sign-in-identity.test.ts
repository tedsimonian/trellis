import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  SIGN_IN_IDENTITY_METHOD,
  SIGN_IN_IDENTITY_ROUTE,
  signInIdentityAnswerIn,
  signInIdentityDeletionRequest,
} from './sign-in-identity.js';

void test('the deletion request names the engine identity route and the session', () => {
  const request = signInIdentityDeletionRequest('https://engine.example/', 'session-token');
  assert.equal(request.url, `https://engine.example${SIGN_IN_IDENTITY_ROUTE}`);
  assert.equal(request.method, SIGN_IN_IDENTITY_METHOD);
  assert.equal(request.headers['authorization'], 'Bearer session-token');
});

void test('a JSON deletion answer is read, and a body that is not JSON is not', () => {
  assert.deepEqual(signInIdentityAnswerIn(200, '{"deleted":true}'), { deleted: true });
  assert.deepEqual(signInIdentityAnswerIn(502, '<html>no</html>'), {
    deleted: false,
    reason: 'The engine answered 502.',
  });
});
