import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';

import type { ApiDependencies } from './dependencies.js';
import { handleApi } from './handler.js';

const AUTH_USER_ID = '7b1c9f64-3f3e-4c0a-9d1e-2f5a6b7c8d90';

interface AuthStub {
  live: boolean;
  deleteStatus: number;
}

const auth: AuthStub = { live: true, deleteStatus: 200 };
const purged: string[] = [];
const servers: http.Server[] = [];
let api = '';

function tokenFor(authUserId: string): string {
  const payload = Buffer.from(JSON.stringify({ sub: authUserId })).toString('base64url');
  return `header.${payload}.signature`;
}

function answer(response: http.ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

function answerWhoIsAsking(request: http.IncomingMessage, response: http.ServerResponse): void {
  if (request.headers.authorization !== `Bearer ${tokenFor(AUTH_USER_ID)}`) {
    answer(response, 403, { error_code: 'bad_jwt' });
    return;
  }
  if (auth.live) answer(response, 200, { id: AUTH_USER_ID });
  else answer(response, 403, { error_code: 'user_not_found' });
}

function stubAuth(request: http.IncomingMessage, response: http.ServerResponse): void {
  if (request.method !== 'DELETE') {
    answerWhoIsAsking(request, response);
    return;
  }
  const status = auth.live ? auth.deleteStatus : 404;
  if (status === 200) auth.live = false;
  answer(response, status, {});
}

async function listen(handler: http.RequestListener): Promise<string> {
  const server = http.createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
}

function dependencies(authUrl: string): ApiDependencies {
  const store = {
    deleteAccount: (authUserId: string) => {
      purged.push(authUserId);
      return Promise.resolve();
    },
  };
  return {
    env: {
      SUPABASE_URL: authUrl,
      SUPABASE_SECRET_KEY: 'secret',
      SUPABASE_PUBLISHABLE_KEY: 'publishable',
      posthog: null,
    },
    store,
  } as unknown as ApiDependencies;
}

function askToDelete(token: string): Promise<Response> {
  return fetch(`${api}/account`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${token}` },
  });
}

before(async () => {
  const deps = dependencies(await listen(stubAuth));
  api = await listen((request, response) => void handleApi(deps, request, response));
});

beforeEach(() => {
  auth.live = true;
  auth.deleteStatus = 200;
  purged.length = 0;
});

after(() => {
  for (const server of servers) server.close();
});

void test('deleting an account removes its rows and its sign-in', async () => {
  const response = await askToDelete(tokenFor(AUTH_USER_ID));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true });
  assert.deepEqual(purged, [AUTH_USER_ID]);
  assert.equal(auth.live, false);
});

void test('asking again after the account is gone is confirmed again', async () => {
  await askToDelete(tokenFor(AUTH_USER_ID));
  const repeat = await askToDelete(tokenFor(AUTH_USER_ID));
  assert.equal(repeat.status, 200);
  assert.deepEqual(await repeat.json(), { deleted: true });
});

void test('a sign-in that cannot be deleted is not confirmed, and asking again works', async () => {
  auth.deleteStatus = 500;
  const failed = await askToDelete(tokenFor(AUTH_USER_ID));
  assert.equal(failed.ok, false);
  auth.deleteStatus = 200;
  assert.equal((await askToDelete(tokenFor(AUTH_USER_ID))).status, 200);
});

void test('a token Auth refuses deletes nothing', async () => {
  auth.live = false;
  const forged = `${tokenFor(AUTH_USER_ID)}-forged`;
  assert.equal((await askToDelete(forged)).status, 401);
  assert.deepEqual(purged, []);
});
