import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appVersionIn, createProductAnalytics } from './analytics.js';

await test('a blank app version header stays absent', () => {
  assert.equal(appVersionIn(''), null);
  assert.equal(appVersionIn('  '), null);
  assert.equal(appVersionIn(undefined), null);
  assert.equal(appVersionIn('0.1.0'), '0.1.0');
});

await test('missing PostHog records nothing', async () => {
  const analytics = createProductAnalytics(null);
  await analytics.capture({
    distinctId: 'user_1',
    event: 'garden_session_opened',
    appVersion: '0.1.0',
    properties: {},
  });
});
