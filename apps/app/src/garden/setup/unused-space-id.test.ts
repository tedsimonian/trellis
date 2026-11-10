import assert from 'node:assert/strict';
import { test } from 'node:test';

import { unusedSpaceId } from './unused-space-id';

const AT = new Date(1_810_128_600_334);

void test('a new space takes the instant it was added', () => {
  assert.equal(unusedSpaceId(AT, []), 'space-1810128600334');
});

void test('a space added in the same millisecond as another steps past it', () => {
  assert.equal(unusedSpaceId(AT, ['space-1810128600334']), 'space-1810128600335');
});

void test('a run of taken ids is stepped past to the first free one', () => {
  const taken = ['space-1810128600334', 'space-1810128600335', 'space-1810128600336'];
  assert.equal(unusedSpaceId(AT, taken), 'space-1810128600337');
});

void test('ids from other instants do not move the new one', () => {
  assert.equal(unusedSpaceId(AT, ['space-1810128600333', 'space-other']), 'space-1810128600334');
});
