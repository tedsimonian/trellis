import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

import type { ProductEvent } from './analytics.js';
import type { ApiDependencies } from './dependencies.js';
import { saveJournalAnswer } from './journal-routes.js';
import { createMemoryStore } from './memory-store.js';

const TASK_ID = '11111111-1111-4111-8111-111111111111';

await test('a journal answer is stored and recorded as a product event', async () => {
  const store = createMemoryStore();
  const events: ProductEvent[] = [];
  const answer = await postAnswer(testDeps(store, events), { task_id: TASK_ID, outcome: 'done' });
  assertStoredAnswer(answer.status, store, events);
});

function assertStoredAnswer(
  status: number,
  store: ReturnType<typeof createMemoryStore>,
  events: ProductEvent[],
): void {
  const stored = store.answers[0];
  const recorded = events[0];
  assert.equal(status, 201);
  assert.ok(stored);
  assert.ok(recorded);
  assert.equal(stored.outcome, 'done');
  assert.equal(stored.note, null);
  assert.equal(recorded.event, 'journal_answer_recorded');
  assert.equal(recorded.appVersion, '0.1.0');
}

function testDeps(
  store: ReturnType<typeof createMemoryStore>,
  events: ProductEvent[],
): ApiDependencies {
  return {
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SECRET_KEY: 'sb_secret_test',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      posthog: null,
    },
    store,
    photos: unusedPhotos(),
    catalogue: [],
    clock: () => new Date('2026-12-25T00:00:00Z'),
    flags: {
      readingFor: () => Promise.resolve({}),
      readFlag: () => Promise.resolve({ on: false, variant: null }),
    },
    analytics: {
      capture: (event) => {
        events.push(event);
        return Promise.resolve();
      },
    },
  };
}

async function postAnswer(
  deps: ApiDependencies,
  body: unknown,
): Promise<{ readonly status: number; readonly payload: unknown }> {
  const server = createServer((request, response) => {
    void saveJournalAnswer({
      deps,
      request,
      response,
      caller: {
        personId: 'person',
        authUserId: '77777777-7777-4777-8777-777777777777',
        trellisRole: null,
      },
    });
  });
  await listen(server);
  const address = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${String(address.port)}/journal/answers`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-app-version': '0.1.0' },
    body: JSON.stringify(body),
  });
  const payload: unknown = await response.json();
  server.close();
  return { status: response.status, payload };
}

function listen(server: ReturnType<typeof createServer>): Promise<void> {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve();
    });
  });
}

function unusedPhotos(): ApiDependencies['photos'] {
  return new Proxy({} as ApiDependencies['photos'], {
    get() {
      throw new Error('Saving an answer must not read photos.');
    },
  });
}
