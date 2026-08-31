import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as account from './unit-preferences-account';
import { writeUnitPreferences } from './unit-preferences-account';

/**
 * The write, over the shapes the Supabase client really answers with.
 *
 * What the store owes the gardener turns on telling the account's own judgement
 * of a press from a request that never reached it, and that reading is made
 * here. Getting it wrong is not a cosmetic fault either way: a refusal reported
 * for a dropped request draws a failure card about an account that said nothing,
 * and a press reported as delivered when it was not would be lost.
 *
 * There was an asking call beside it until 29 August 2026, which is what most of
 * these shapes were first collected for; see the last block in this file.
 *
 * The shapes are the client's own rather than invented. It is built without
 * `throwOnError`, so it does not reject on a dropped request: it catches the
 * transport failure and answers a reply of its own at status 0, carrying an
 * error whose code is the empty string. That reply is the one this file was
 * opened for, because it is the one a code comparison alone cannot tell from a
 * real refusal.
 *
 * The replies PostgREST writes in front of its own schema are the rest of it,
 * and they are worse: a refused session, an exhausted pool and a schema cache
 * that has not loaded each carry a real code, so only reading the status apart
 * from the code tells them from the function's own answer. That is why the edge
 * asks a positive question, whether the function itself answered, rather than
 * naming the replies to refuse.
 */

/** What the mocked client answers this call with, set per test. */
const server = vi.hoisted((): { reply: unknown } => ({ reply: null }));

vi.mock('./supabase', () => ({
  supabase: {
    rpc: () => Promise.resolve(server.reply),
  },
}));

/**
 * What the client answers where the request never reached the server.
 *
 * `PostgrestBuilder.then`'s own shape for a caught transport failure. A POST is
 * not one of its retryable methods, so this is what one dropped request looks
 * like rather than what three do.
 */
const NEVER_ANSWERED = {
  error: { message: 'FetchError: Network request failed', details: '', hint: '', code: '' },
  data: null,
  count: null,
  status: 0,
  statusText: '',
};

/** What PostgREST answers where the schema does not carry the function at all. */
const NO_SUCH_FUNCTION = {
  error: {
    message: 'Could not find the function public.set_unit_preferences in the schema cache',
    details: null,
    hint: null,
    code: 'PGRST202',
  },
  data: null,
  count: null,
  status: 404,
  statusText: 'Not Found',
};

/**
 * What it answers where the function is there and refuses the null half.
 *
 * `P0001` is the SQLSTATE of a plpgsql `RAISE EXCEPTION`, which is what
 * migration 0035 does before it reaches its UPDATE, and `probeUnitPreferences`
 * holds that refusal against the real migrations.
 */
const REFUSED_THE_NULL_HALF = {
  error: {
    message: 'the units are set with both a length system and a temperature scale',
    details: null,
    hint: null,
    code: 'P0001',
  },
  data: null,
  count: null,
  status: 400,
  statusText: 'Bad Request',
};

/**
 * What something in front of PostgREST answers with a page of its own.
 *
 * The body does not parse as JSON, so the client reports a message and no code
 * at all. Whatever replied is not the thing being asked, so it can say nothing
 * about the schema either.
 */
const A_GATEWAY_ANSWERED_INSTEAD = {
  error: { message: '<html>502 Bad Gateway</html>' },
  data: null,
  count: null,
  status: 502,
  statusText: 'Bad Gateway',
};

/**
 * What PostgREST answers where it would not accept the session.
 *
 * The reply carries a real code, so a reader that only checks for one takes a
 * shut door for the function's own answer. It never reached the function.
 */
const SESSION_REFUSED = {
  error: {
    message: 'JWT expired',
    details: null,
    hint: null,
    code: 'PGRST301',
  },
  data: null,
  count: null,
  status: 401,
  statusText: 'Unauthorized',
};

/** The same thing one step further in: a session it took and would not let through. */
const SESSION_FORBIDDEN = {
  error: {
    message: 'permission denied for function set_unit_preferences',
    details: null,
    hint: null,
    code: '42501',
  },
  data: null,
  count: null,
  status: 403,
  statusText: 'Forbidden',
};

/**
 * What PostgREST answers where it could not get a connection out of the pool.
 *
 * Its connection layer answering in front of the schema, and it carries a real
 * code of its own. The function was never reached, so nothing about this reply
 * says whether the schema holds it.
 */
const POOL_RAN_OUT = {
  error: {
    message: 'Could not connect with the database due to timeout in the pool',
    details: null,
    hint: null,
    code: 'PGRST003',
  },
  data: null,
  count: null,
  status: 503,
  statusText: 'Service Unavailable',
};

/**
 * What it answers before its schema cache has loaded.
 *
 * The same thing one step along: it is up, it cannot see the schema yet, and the
 * reply carries a real code. Reading it as the function answering would be
 * reading "I cannot see the schema" as "the schema does not hold this".
 */
const SCHEMA_CACHE_NOT_LOADED = {
  error: {
    message: 'Could not query the database for the schema cache',
    details: null,
    hint: null,
    code: 'PGRST002',
  },
  data: null,
  count: null,
  status: 503,
  statusText: 'Service Unavailable',
};

/** A call that went through and was not refused, which a later schema could give. */
const WENT_THROUGH = {
  error: null,
  data: null,
  count: null,
  status: 204,
  statusText: 'No Content',
};

beforeEach(() => {
  server.reply = null;
});

describe('writeUnitPreferences', () => {
  /** What the gardener pressed. */
  const PRESSED = { length: 'metric', temperature: 'celsius' } as const;

  it('says stored where the write went through', async () => {
    server.reply = WENT_THROUGH;

    await expect(writeUnitPreferences(PRESSED)).resolves.toEqual({ kind: 'stored' });
  });

  it('answers rather than raising, unlike the read beside it', async () => {
    // The read asks a question, and a question that could not be put has one
    // answer. This is a press on its way to the account, and what the store owes
    // the gardener turns on whether the account judged it or never heard it, so
    // the two failures arrive as two answers rather than as one rejection.
    server.reply = NEVER_ANSWERED;

    await expect(writeUnitPreferences(PRESSED)).resolves.toEqual({
      kind: 'unreachable',
      reason: NEVER_ANSWERED.error.message,
    });
  });

  it('says refused where the function itself answered', async () => {
    // Both shapes: a project the write path has never reached, which no hosted
    // project is as of 29 August 2026, and one that has it and would not take
    // this press. Each is the account's own judgement and is worth saying to the
    // gardener once.
    server.reply = NO_SUCH_FUNCTION;
    await expect(writeUnitPreferences(PRESSED)).resolves.toEqual({
      kind: 'refused',
      reason: NO_SUCH_FUNCTION.error.message,
    });

    server.reply = REFUSED_THE_NULL_HALF;
    await expect(writeUnitPreferences(PRESSED)).resolves.toEqual({
      kind: 'refused',
      reason: REFUSED_THE_NULL_HALF.error.message,
    });
  });

  it('says unreachable for everything that replied in front of the function', async () => {
    // The same replies the asking call refuses to read as an answer, read here
    // as an account that never heard the press. A gardener told their units were
    // refused because a connection pool was full would be told something untrue
    // about their own account, and the press would be dropped for it.
    for (const reply of [
      A_GATEWAY_ANSWERED_INSTEAD,
      SESSION_REFUSED,
      SESSION_FORBIDDEN,
      POOL_RAN_OUT,
      SCHEMA_CACHE_NOT_LOADED,
    ]) {
      server.reply = reply;

      await expect(writeUnitPreferences(PRESSED)).resolves.toMatchObject({ kind: 'unreachable' });
    }
  });
});

describe('the retired asking call', () => {
  it('is gone, so nothing here asks the schema a question on every launch', () => {
    // `accountCarriesUnits` called the write path with a null half on every
    // mount to find out whether the schema carried `set_unit_preferences` at
    // all. It is retired: `pnpm db:drift` on 29 August 2026 reports both hosted
    // projects level at 45 migrations, so both hold 0035 and the question has
    // one answer. Asserting the export rather than the absence of a call,
    // because a launch round trip that costs a `P0001` in the project's logs
    // comes back the moment somebody exports a way to make one again.
    expect(Object.keys(account).toSorted()).toEqual([
      'readUnitPreferences',
      'writeUnitPreferences',
    ]);
  });
});
