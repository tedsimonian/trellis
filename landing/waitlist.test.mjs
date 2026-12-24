import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answerWaitlist, readSignup } from './waitlist.mjs';

void test('a valid email is a signup, and a filled honeypot is not stored', () => {
  assert.deepEqual(readSignup({ email: ' Pat@Example.COM ', source: 'hero' }), {
    kind: 'signup',
    email: 'pat@example.com',
    source: 'hero',
  });
  assert.deepEqual(readSignup({ email: 'pat@example.com', website: 'https://spam.example' }), {
    kind: 'honeypot',
  });
});

void test('an empty or malformed email is refused', () => {
  assert.deepEqual(readSignup({}), { kind: 'invalid' });
  assert.deepEqual(readSignup({ email: 'not-an-email' }), { kind: 'invalid' });
});

void test('the waitlist answers a bad email without asking the store', async () => {
  const answer = await answerWaitlist({ email: 'nope' }, {});
  assert.equal(answer.status, 400);
  assert.equal(answer.body.ok, false);
});

void test('a honeypot signup looks stored and never reaches the store', async () => {
  const answer = await answerWaitlist(
    { email: 'pat@example.com', website: 'bot' },
    { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_test' },
  );
  assert.deepEqual(answer, {
    status: 200,
    body: { ok: true, status: 'subscribed', email: '' },
  });
});

void test('a new email is stored, and a repeat is already subscribed', async () => {
  const env = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_test',
  };
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 201 });
  try {
    const stored = await answerWaitlist({ email: 'pat@example.com' }, env);
    assert.equal(stored.status, 200);
    assert.equal(stored.body.status, 'subscribed');
    globalThis.fetch = async () => new Response(JSON.stringify({ code: '23505' }), { status: 409 });
    const again = await answerWaitlist({ email: 'pat@example.com' }, env);
    assert.equal(again.body.status, 'already_subscribed');
  } finally {
    globalThis.fetch = original;
  }
});
