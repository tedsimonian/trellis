import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import process from 'node:process';
import { test } from 'node:test';

import { SENSOR_CONNECT_ROUTE, SIGN_IN_IDENTITY_ROUTE } from '@trellis/domain';

const SENSOR_KEY_BYTES = 32;

process.env['SUPABASE_URL'] = 'http://127.0.0.1:54321';
process.env['SUPABASE_SECRET_KEY'] = 'sb_secret_engine_route_test';
process.env['TRELLIS_SENSOR_SECRET_KEY'] = Buffer.alloc(SENSOR_KEY_BYTES).toString('base64');

const { default: signInIdentity } = await import('./sign-in-identity/handler.js');
const { default: sensorConnect } = await import('./sensors/handler.js');

const ROUTES = new Map<string, typeof signInIdentity>([
  [SIGN_IN_IDENTITY_ROUTE, signInIdentity],
  [SENSOR_CONNECT_ROUTE, sensorConnect],
]);

interface EngineAnswer {
  readonly status: number;
  readonly body: string;
}

/**
 * Serves the engine identity and sensor routes on a free port for one request, then closes.
 */
async function askEngine(method: string, path: string): Promise<EngineAnswer> {
  const server = createServer((request, response) => {
    const route = [...ROUTES.entries()].find(([routePath]) =>
      request.url?.startsWith(routePath),
    )?.[1];
    if (route === undefined) {
      response.writeHead(404).end('missing');
      return;
    }
    void route(request, response);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address() as AddressInfo;
  try {
    const answer = await fetch(`http://127.0.0.1:${String(address.port)}${path}`, { method });
    return { status: answer.status, body: await answer.text() };
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error === undefined) resolve();
        else reject(error);
      });
    });
  }
}

void test('identity deletion without a session is refused', async () => {
  const answer = await askEngine('DELETE', SIGN_IN_IDENTITY_ROUTE);
  assert.equal(answer.status, 401);
  assert.deepEqual(JSON.parse(answer.body), {
    deleted: false,
    reason: 'That request carried no session.',
  });
});

void test('identity deletion answers only DELETE', async () => {
  const answer = await askEngine('GET', SIGN_IN_IDENTITY_ROUTE);
  assert.equal(answer.status, 405);
});

void test('a sensor connection without a session is refused', async () => {
  const answer = await askEngine('POST', SENSOR_CONNECT_ROUTE);
  assert.equal(answer.status, 401);
  assert.deepEqual(JSON.parse(answer.body), {
    kind: 'refused',
    reason: 'Sign in to connect a sensor.',
  });
});

void test('a sensor connection answers only POST', async () => {
  const answer = await askEngine('GET', SENSOR_CONNECT_ROUTE);
  assert.equal(answer.status, 405);
});
