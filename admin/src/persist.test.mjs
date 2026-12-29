import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';
import { test } from 'node:test';

import { addNote } from './actions.mjs';
import { persistAudit } from './persist.mjs';

const CAPTURE_PATH = '/i/v0/e/';
const NOTE_TEXT = 'Asked about their tomatoes';

/**
 * Runs `use` against a store with no dashboard tables and a PostHog that records what it is sent.
 *
 * @param use - What the dashboard does
 * @returns What `use` returned and the bodies PostHog received
 */
async function withoutStoreTables(use) {
  const captured = [];
  const server = createServer(async (request, response) => {
    const body = await text(request);
    if (request.url === CAPTURE_PATH) captured.push(body);
    response.writeHead(request.url === CAPTURE_PATH ? 200 : 404);
    response.end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = `http://127.0.0.1:${server.address().port}`;
  Object.assign(process.env, {
    SUPABASE_URL: address,
    SUPABASE_SECRET_KEY: 'sb_secret_test',
    POSTHOG_HOST: address,
    POSTHOG_KEY: 'phc_test',
  });
  try {
    return { result: await use(), captured };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

await test('a dashboard event names its version and asks PostHog not to guess a place', async () => {
  const { captured } = await withoutStoreTables(() =>
    persistAudit({ id: 'aud-1', actorId: 'staff', action: 'signin' }),
  );
  assert.equal(captured.length, 1);
  const { properties } = JSON.parse(captured[0]);
  assert.equal(properties.$geoip_disable, true);
  assert.match(properties.$app_version, /^\d+\.\d+\.\d+/u);
});

await test('a support note the store refuses is an error and never reaches PostHog', async () => {
  const state = { gardeners: [{ id: 'gardener' }], notes: [], audit: [] };
  const { result, captured } = await withoutStoreTables(() =>
    addNote({ state, actor: { id: 'staff', name: 'Staff' }, gardenerId: 'gardener', text: NOTE_TEXT }),
  );
  assert.equal(result.status, 503);
  assert.deepEqual(state.notes, []);
  assert.deepEqual(captured, []);
});
