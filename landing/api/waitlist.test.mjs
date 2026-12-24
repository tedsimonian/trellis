import assert from 'node:assert/strict';
import { test } from 'node:test';

import handler from './waitlist.js';

function response() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(chunk) {
      this.body = chunk ?? '';
    },
  };
}

void test('the waitlist route refuses a method that is not POST', async () => {
  const res = response();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 405);
});

void test('the waitlist route refuses a body that is not JSON', async () => {
  const res = response();
  await handler({ method: 'POST', body: '{' }, res);
  assert.equal(res.statusCode, 400);
});
