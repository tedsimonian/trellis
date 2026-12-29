import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import process from 'node:process';
import { text } from 'node:stream/consumers';
import { test } from 'node:test';

import { createApiHandler } from './host.js';
import { withLocalServer } from './local-server.js';
import { readServedCatalogue } from './served-catalogue.js';

const SIGNED_IN_USER = '{"id":"77777777-7777-4777-8777-777777777777"}';
const PRIVATE_DETAIL = 'jane@example.com at 49.24966';
const PRIVATE_DATABASE_ERROR = JSON.stringify({ code: '53300', message: PRIVATE_DETAIL });
const NOTHING_LISTENS_HERE = 'http://127.0.0.1:9';

const catalogue = await readServedCatalogue();

interface Neighbours {
  readonly supabase: string;
  readonly sentry: string;
}

/**
 * Answers one phone request with the API built the way Vercel builds it, from environment
 * variables alone.
 */
async function askHostedApi(
  { supabase, sentry }: Neighbours,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  Object.assign(process.env, {
    SUPABASE_URL: supabase,
    SUPABASE_SECRET_KEY: 'sb_secret_api_host_test',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_api_host_test',
    SENTRY_DSN: `${sentry.replace('://', '://public@')}/7`,
    POSTHOG_KEY: '',
    POSTHOG_HOST: '',
  });
  const answer = createApiHandler(catalogue);
  return withLocalServer(
    (request, response) => void answer(request, response),
    async (api) => {
      const response = await fetch(`${api}${path}`, init);
      return new Response(await response.text(), { status: response.status });
    },
  );
}

const NO_NEIGHBOURS = { supabase: NOTHING_LISTENS_HERE, sentry: NOTHING_LISTENS_HERE };

/**
 * Stands in for Supabase on the day its database refuses every call.
 */
function signsInButCannotRead(request: IncomingMessage, response: ServerResponse): void {
  if (request.url?.startsWith('/auth/') === true) {
    response.end(SIGNED_IN_USER);
    return;
  }
  response.writeHead(500, { 'content-type': 'application/json' }).end(PRIVATE_DATABASE_ERROR);
}

await test('a phone with no session can read every plant', async () => {
  const response = await askHostedApi(NO_NEIGHBOURS, '/catalogue');
  assert.equal(response.status, 200);
  const { plants } = (await response.json()) as { readonly plants: readonly unknown[] };
  assert.equal(plants.length, catalogue.length);
});

await test('a phone with no session is refused a garden', async () => {
  const response = await askHostedApi(NO_NEIGHBOURS, '/garden');
  assert.equal(response.status, 401);
});

await test('an unexpected failure is reported once and neither the phone nor the report learns private details', async () => {
  const reports: string[] = [];
  const collectReport = async (request: IncomingMessage, response: ServerResponse) => {
    reports.push(await text(request));
    response.end('{}');
  };
  const answer = await withLocalServer(signsInButCannotRead, (supabase) =>
    withLocalServer(
      (request, response) => void collectReport(request, response),
      (sentry) =>
        askHostedApi({ supabase, sentry }, '/garden', {
          headers: { authorization: 'Bearer private-token' },
        }),
    ),
  );
  assert.equal(answer.status, 500);
  assert.equal(reports.length, 1);
  const [report = ''] = reports;
  assert.match(report, /rebuild_ensure_auth_person failed with 53300/);
  assert.match(report, /"surface":"api"/);
  assert.doesNotMatch(`${await answer.text()}${report}`, /jane|49\.24966|private-token/);
});
