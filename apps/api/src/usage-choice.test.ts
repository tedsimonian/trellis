import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createProductAnalytics } from './analytics.js';
import { createCrashReports } from './crash-reports.js';
import type { ApiDependencies } from './dependencies.js';
import { createFlagService } from './flags.js';
import { createMemoryDependencies } from './memory-dependencies.js';
import { createMemoryStore } from './memory-store.js';
import { STAND_IN_FLAG, sentToPostHog, type SentToPostHog } from './posthog-stand-in.js';
import { SIGNED_IN_USER, withSignedInApi } from './signed-in-api.js';

type Headers = Readonly<Record<string, string>>;

const NO_CHOICE: Headers = {};
const USAGE_OFF: Headers = { 'X-Trellis-Usage': 'off' };
const SAVED_TIME = { amount: 2, period: 'week' };
const ANSWER = { task_id: '11111111-1111-4111-8111-111111111111', outcome: 'done' };
const COUNTED_REQUESTS = [
  { method: 'POST', path: '/session' },
  { method: 'POST', path: '/garden/time', body: SAVED_TIME },
  { method: 'POST', path: '/journal/answers', body: ANSWER },
  { method: 'GET', path: '/flags' },
  { method: 'GET', path: `/flags/${STAND_IN_FLAG}` },
];

interface PhoneRequest {
  readonly method: string;
  readonly path: string;
  readonly body?: unknown;
}

async function send(api: string, request: PhoneRequest, headers: Headers): Promise<Response> {
  return fetch(`${api}${request.path}`, {
    method: request.method,
    headers: { authorization: 'Bearer any', ...headers },
    ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
  });
}

async function useEveryCountedRoute(headers: Headers): Promise<{
  readonly sent: readonly SentToPostHog[];
  readonly statuses: readonly number[];
  readonly answersStored: number;
  readonly flag: unknown;
}> {
  const store = createMemoryStore();
  const statuses: number[] = [];
  let flag: unknown;
  const sent = await sentToPostHog((posthog) => {
    const deps = {
      ...createMemoryDependencies(store),
      analytics: createProductAnalytics(posthog),
      flags: createFlagService(posthog),
    };
    return withSignedInApi(deps, async (api) => {
      for (const request of COUNTED_REQUESTS) {
        const answer = await send(api, request, headers);
        statuses.push(answer.status);
        flag = await answer.json();
      }
    });
  });
  return { sent, statuses, answersStored: store.answers.length, flag };
}

async function crashReportWhen(headers: Headers): Promise<string> {
  let report = '';
  const deps: ApiDependencies = {
    ...createMemoryDependencies({
      ...createMemoryStore(),
      setTime: () => Promise.reject(new Error(`${SIGNED_IN_USER} at 49.24966`)),
    }),
    crashes: createCrashReports(
      { sentryDsn: 'https://k@s.example/7', environment: 'test' },
      (_url, init) => {
        report = typeof init?.body === 'string' ? init.body : '';
        return Promise.resolve(new Response());
      },
    ),
  };
  await withSignedInApi(deps, (api) =>
    send(api, { method: 'POST', path: '/garden/time', body: SAVED_TIME }, headers),
  );
  return report;
}

await test('a phone with usage counts off is answered and PostHog hears nothing', async () => {
  const outcome = await useEveryCountedRoute(USAGE_OFF);
  assert.deepEqual(outcome.sent, []);
  assert.deepEqual(outcome.statuses, [200, 200, 201, 200, 200]);
  assert.equal(outcome.answersStored, 1);
  assert.deepEqual(outcome.flag, { key: STAND_IN_FLAG, on: false, variant: null });
});

await test('a phone that names no choice is counted', async () => {
  const outcome = await useEveryCountedRoute(NO_CHOICE);
  const bodies = outcome.sent.map(({ body }) => body).join('\n');
  for (const event of [
    'garden_session_opened',
    'garden_time_saved',
    'journal_answer_recorded',
    '$feature_flag_called',
  ]) {
    assert.ok(bodies.includes(`"${event}"`), event);
  }
  assert.deepEqual(outcome.statuses, [200, 200, 201, 200, 200]);
  assert.deepEqual(outcome.flag, { key: STAND_IN_FLAG, on: true, variant: null });
});

await test('an API failure is still reported with usage off, and names nobody', async () => {
  const report = await crashReportWhen(USAGE_OFF);
  assert.match(report, /"surface":"api"/);
  assert.ok(!report.includes(SIGNED_IN_USER));
  assert.doesNotMatch(report, /49\.2/);
});
