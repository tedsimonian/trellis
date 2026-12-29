import assert from 'node:assert/strict';
import { test } from 'node:test';

import { WriteRefusedByDatabase } from './failure.js';
import { handleApi } from './handler.js';
import { withLocalServer } from './local-server.js';
import { createMemoryDependencies } from './memory-dependencies.js';
import { createMemoryStore } from './memory-store.js';

interface Outcome {
  readonly status: number;
  readonly body: string;
  readonly reported: readonly unknown[];
}

async function saveTimeWhen(storeFails: Error, body: string): Promise<Outcome> {
  const reported: unknown[] = [];
  const store = { ...createMemoryStore(), setTime: () => Promise.reject(storeFails) };
  const deps = {
    ...createMemoryDependencies(store),
    crashes: {
      report: (error: unknown) => {
        reported.push(error);
        return Promise.resolve();
      },
    },
  };
  return withLocalServer(
    (_request, response) => response.end('{"id":"77777777-7777-4777-8777-777777777777"}'),
    (auth) =>
      withLocalServer(
        (request, response) =>
          void handleApi({ ...deps, env: { ...deps.env, SUPABASE_URL: auth } }, request, response),
        async (api) => {
          const answer = await fetch(`${api}/garden/time`, {
            method: 'POST',
            headers: { authorization: 'Bearer any' },
            body,
          });
          return { status: answer.status, body: await answer.text(), reported };
        },
      ),
  );
}

await test('a store that breaks is reported and the phone is not told why', async () => {
  const broken = new Error('connect ECONNREFUSED 10.0.0.1');
  const outcome = await saveTimeWhen(broken, '{"amount":2,"period":"week"}');
  assert.equal(outcome.status, 500);
  assert.doesNotMatch(outcome.body, /10\.0\.0\.1/);
  assert.deepEqual(outcome.reported, [broken]);
});

await test('a refused write and an unreadable body are answered and not reported', async () => {
  const refusal = new WriteRefusedByDatabase('found no person');
  const refused = await saveTimeWhen(refusal, '{"amount":2,"period":"week"}');
  const unreadable = await saveTimeWhen(refusal, '{');
  assert.deepEqual([refused.status, unreadable.status], [400, 400]);
  assert.deepEqual([...refused.reported, ...unreadable.reported], []);
});
