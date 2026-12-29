import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

import { requestDeletion } from './browser/request-deletion.js';

const TOKEN = 'session-token';
const reply = { status: 200, body: '{"deleted":true}' };
const server = http.createServer((request, response) => {
  const asked = `${String(request.method)} ${String(request.url)} ${String(request.headers.authorization)}`;
  const isDeletion = asked === `DELETE /account Bearer ${TOKEN}`;
  response.writeHead(isDeletion ? reply.status : 404).end(reply.body);
});
let api = '';

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  api = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
});

after(() => {
  server.close();
});

void test('the account is gone only when the server says it is deleted', async () => {
  assert.equal(await requestDeletion(api, TOKEN), true);
});

void test('a refusal, an unexpected answer and no answer are all failures', async () => {
  reply.status = 400;
  assert.equal(await requestDeletion(api, TOKEN), false);
  reply.status = 200;
  reply.body = '<html></html>';
  assert.equal(await requestDeletion(api, TOKEN), false);
  assert.equal(await requestDeletion('http://127.0.0.1:1', TOKEN), false);
});
