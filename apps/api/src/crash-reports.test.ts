import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createCrashReports } from './crash-reports.js';
import { API_RELEASE } from './release.js';
import { DatabaseCallFailed } from './rpc.js';

const ENV = { sentryDsn: 'https://public@sentry.example/7', environment: 'test' };

async function reportOf(error: unknown): Promise<string> {
  let sent = '';
  const crashes = createCrashReports(ENV, (_url, init) => {
    sent = typeof init?.body === 'string' ? init.body : '';
    return Promise.resolve(new Response());
  });
  await crashes.report(error);
  return sent;
}

await test('a crash report says where the API failed and quotes nothing from the message', async () => {
  const sent = await reportOf(new TypeError('jane@example.com\n    at 49.24966 (Vancouver:1:2)'));
  assert.doesNotMatch(sent, /jane|49\.2|Vancouver/);
  assert.match(sent, /crash-reports\.test\.ts/);
  assert.match(sent, /"surface":"api"/);
  assert.ok(sent.includes(`"release":"${API_RELEASE}"`));
});

await test('a failed database call is named by its function and code alone', async () => {
  const sent = await reportOf(
    new DatabaseCallFailed('rebuild_set_place', { message: 'row (49.24966)', code: '23514' }),
  );
  assert.match(sent, /rebuild_set_place failed with 23514/);
  assert.doesNotMatch(sent, /49\.2/);
});

await test('Sentry being down does not fail the request', async () => {
  const crashes = createCrashReports(ENV, () => Promise.reject(new Error('down')));
  await assert.doesNotReject(crashes.report(new Error('first')));
});
