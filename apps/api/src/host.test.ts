import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import process from 'node:process';
import { after, before, test } from 'node:test';

import { createApiHandler } from './host.js';
import { readServedCatalogue } from './served-catalogue.js';

Object.assign(process.env, {
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_SECRET_KEY: 'sb_secret_api_host_test',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_api_host_test',
  CLERK_GARDEN_SECRET_KEY: 'sk_test_api_host_test',
  CLERK_GARDEN_PUBLISHABLE_KEY: 'pk_test_api_host_test',
  POSTHOG_KEY: '',
  POSTHOG_HOST: '',
});

const catalogue = await readServedCatalogue();
const answer = createApiHandler(catalogue);
const server = createServer((request, response) => {
  void answer(request, response);
});

/**
 * Asks the hosted API with no session, as a phone does before its gardener signs in.
 */
async function askUnsigned(path: string): Promise<Response> {
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${String(port)}${path}`);
}

before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
});

after(() => {
  server.close();
});

void test('a phone with no session can read every plant', async () => {
  const response = await askUnsigned('/catalogue');
  assert.equal(response.status, 200);
  const { plants } = (await response.json()) as { readonly plants: readonly unknown[] };
  assert.equal(plants.length, catalogue.length);
});

void test('a phone with no session is refused a garden', async () => {
  const response = await askUnsigned('/garden');
  assert.equal(response.status, 401);
});
