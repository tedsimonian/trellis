import assert from 'node:assert/strict';
import { test } from 'node:test';

import { flagSync, flagsAreInSync } from './sync.js';

await test('matching key lists stay in sync', () => {
  assert.equal(flagsAreInSync(flagSync(['a'], ['a'])), true);
});

await test('a flag set only in PostHog is unread in code', () => {
  const sync = flagSync([], ['new-journal']);
  assert.deepEqual(sync.unreadInCode, ['new-journal']);
  assert.equal(flagsAreInSync(sync), false);
});

await test('a flag named only in code is missing in PostHog', () => {
  const sync = flagSync(['new-journal'], []);
  assert.deepEqual(sync.missingInPostHog, ['new-journal']);
  assert.equal(flagsAreInSync(sync), false);
});
