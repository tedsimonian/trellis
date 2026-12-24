import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tokenIn } from './http.js';

void test('a bearer header yields the session token', () => {
  assert.equal(tokenIn('Bearer session-token'), 'session-token');
});

void test('a header that is not a bearer token yields nothing', () => {
  assert.equal(tokenIn(undefined), null);
  assert.equal(tokenIn('Basic abc'), null);
  assert.equal(tokenIn('Bearer'), null);
});
