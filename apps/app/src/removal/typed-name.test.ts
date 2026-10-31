import assert from 'node:assert/strict';
import { test } from 'node:test';

import { typedNameFor, typedNameMatches } from './typed-name';

const typed = typedNameFor('Delete my account');

test('the phrase matches in any letter case', () => {
  assert.equal(typedNameMatches(typed, 'Delete my account'), true);
  assert.equal(typedNameMatches(typed, 'delete my account'), true);
  assert.equal(typedNameMatches(typed, 'DELETE MY ACCOUNT'), true);
  assert.equal(typedNameMatches(typed, 'Delete My Account'), true);
});

test('leading and trailing spaces are ignored', () => {
  assert.equal(typedNameMatches(typed, '  delete my account '), true);
});

test('the words themselves must be exact', () => {
  assert.equal(typedNameMatches(typed, 'delete account'), false);
  assert.equal(typedNameMatches(typed, 'delete  my account'), false);
  assert.equal(typedNameMatches(typed, ''), false);
});

test('no phrase asked means always armed', () => {
  assert.equal(typedNameMatches(null, ''), true);
});
