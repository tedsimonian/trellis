import { beforeEach, describe, expect, it, vi } from 'vitest';

import { accountCarriesUnits, writeUnitPreferences } from './unit-preferences-account';

/**
 * The asking call, over the shapes the Supabase client really answers with.
 *
 * The store above this turns on one condition, whether the account has anywhere
 * to put the two units, and it is asked here. Reading the answer wrongly is not
 * a cosmetic fault: on a project without migration 0035 both columns still carry
 * their own NOT NULL defaults, so an asking call that reports a write path it
 * has not seen lets the row be read and draws metric and Celsius over a gardener
 * who has been reading imperial since their first screen.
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

describe('accountCarriesUnits', () => {
  it('raises for a question the server never answered, rather than reading it as a yes', async () => {
    // The failure this file was written for. Answering true here would let the
    // row be read on a project whose columns are still NOT NULL DEFAULT metric
    // and celsius, and the gardener would be converted on one dropped request.
    server.reply = NEVER_ANSWERED;

    await expect(accountCarriesUnits()).rejects.toThrow('Network request failed');
  });

  it('raises for a reply that carries no code, because that is not PostgREST answering', async () => {
    server.reply = A_GATEWAY_ANSWERED_INSTEAD;

    await expect(accountCarriesUnits()).rejects.toThrow('502');
  });

  it('says the account has nowhere to put them for the one code that means that', async () => {
    server.reply = NO_SUCH_FUNCTION;

    await expect(accountCarriesUnits()).resolves.toBe(false);
  });

  it('says it does where the function is there and refuses the null half', async () => {
    server.reply = REFUSED_THE_NULL_HALF;

    await expect(accountCarriesUnits()).resolves.toBe(true);
  });

  it('raises for a refused session, which carries a code and never reached the function', async () => {
    // The case a code comparison alone gets wrong rather than misses: `PGRST301`
    // is real, so reading the code and not the status would record that the
    // account carries the units on the strength of a door being shut.
    server.reply = SESSION_REFUSED;

    await expect(accountCarriesUnits()).rejects.toThrow('JWT expired');
  });

  it('raises for a forbidden session, for the same reason', async () => {
    server.reply = SESSION_FORBIDDEN;

    await expect(accountCarriesUnits()).rejects.toThrow('permission denied');
  });

  it('raises where the pool ran out, which is a code in front of the function', async () => {
    // The case a deny-list of statuses lets through: `PGRST003` is a real code
    // on a 503, so anything that refuses only status 0, 401 and 403 reads it as
    // PostgREST answering for the function. On an un-migrated project that lets
    // the row be read and converts the gardener on one exhausted pool.
    server.reply = POOL_RAN_OUT;

    await expect(accountCarriesUnits()).rejects.toThrow('timeout in the pool');
  });

  it('raises where the schema cache had not loaded, for the same reason', async () => {
    server.reply = SCHEMA_CACHE_NOT_LOADED;

    await expect(accountCarriesUnits()).rejects.toThrow('schema cache');
  });

  it('says it does for a call that went through', async () => {
    server.reply = WENT_THROUGH;

    await expect(accountCarriesUnits()).resolves.toBe(true);
  });
});

describe('writeUnitPreferences', () => {
  /** What the gardener pressed. */
  const PRESSED = { length: 'metric', temperature: 'celsius' } as const;

  it('says stored where the write went through', async () => {
    server.reply = WENT_THROUGH;

    await expect(writeUnitPreferences(PRESSED)).resolves.toEqual({ kind: 'stored' });
  });

  it('answers rather than raising, unlike the two calls beside it', async () => {
    // The two reads ask a question, and a question that could not be put has one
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
    // Both shapes: a project the write path has never reached, which is every
    // project the app can reach today, and one that has it and would not take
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
