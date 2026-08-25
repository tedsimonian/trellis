import { describe, expect, it, vi } from 'vitest';

import type { EngineClient } from '../supabase.js';

import { identitySteps, UNKNOWN_REASON } from './steps.js';

/**
 * The wiring, which holds three judgements a test can reach and the rule cannot.
 *
 * Whether a session is good, whether a profile is still there, and what an
 * identity the platform says it has never heard of means, are each answered
 * here rather than in `remove.ts`, so each is proved here.
 */

/** The identity these cases are about. */
const CALLER = '33333333-3333-4333-8333-333333333333';

/** The status the platform answers when the identity is already gone. */
const ALREADY_GONE = 404;

/** Something a client threw that is not an error, which is what `reasonFor` is for. */
const NOT_AN_ERROR: unknown = 'nothing useful';

/** A refusal Postgres itself made, which carries a code so nothing retries it. */
const REFUSED = { message: 'permission denied for table profiles', code: '42501' };

/**
 * A client answering exactly what a case says.
 *
 * @param answers.user - What `auth.getUser` answers.
 * @param answers.rows - What the read of `profiles` answers.
 * @param answers.deleted - What `auth.admin.deleteUser` answers.
 * @returns The client.
 */
function client(answers: { user?: unknown; rows?: unknown; deleted?: unknown }): EngineClient {
  const query = {
    select: () => query,
    eq: () => query,
    limit: () => Promise.resolve(answers.rows ?? { data: [], error: null }),
  };
  return {
    auth: {
      getUser: () =>
        Promise.resolve(answers.user ?? { data: { user: { id: CALLER } }, error: null }),
      admin: { deleteUser: () => Promise.resolve(answers.deleted ?? { data: {}, error: null }) },
    },
    from: () => query,
  } as unknown as EngineClient;
}

describe('reading whose session a request carried', () => {
  it('answers the identity the platform recognised', async () => {
    const answer = await identitySteps(client({})).readCaller('a-good-session');

    expect(answer).toEqual({ ok: true, value: CALLER });
  });

  it('answers what the platform said where it recognised nobody', async () => {
    const refused = { data: { user: null }, error: { message: 'That session has expired.' } };

    const answer = await identitySteps(client({ user: refused })).readCaller('a-stale-session');

    expect(answer).toEqual({ ok: false, error: 'That session has expired.' });
  });

  it('answers a reason where the client threw something that is not an error', async () => {
    const thrower = {
      auth: {
        getUser: () => {
          throw NOT_AN_ERROR;
        },
      },
    } as unknown as EngineClient;

    const answer = await identitySteps(thrower).readCaller('a-good-session');

    expect(answer).toEqual({ ok: false, error: UNKNOWN_REASON });
  });
});

describe('asking whether the product still holds a profile', () => {
  it('says it does where the row is there', async () => {
    const rows = { data: [{ id: CALLER }], error: null };

    const answer = await identitySteps(client({ rows })).accountIsStillHere(CALLER);

    expect(answer).toEqual({ ok: true, value: true });
  });

  it('says it does not where the purge has already taken it', async () => {
    const answer = await identitySteps(client({})).accountIsStillHere(CALLER);

    expect(answer).toEqual({ ok: true, value: false });
  });

  it('answers a reason rather than an empty table where the read was refused', async () => {
    const rows = { data: null, error: REFUSED };

    const answer = await identitySteps(client({ rows })).accountIsStillHere(CALLER);

    expect(answer).toEqual({
      ok: false,
      error: 'profiles: permission denied for table profiles | 42501',
    });
  });
});

describe('taking the identity away', () => {
  it('asks for a real deletion and never a shadow of the record', async () => {
    const deleteUser = vi.fn(() => Promise.resolve({ data: {}, error: null }));
    const platform = {
      auth: { admin: { deleteUser } },
    } as unknown as EngineClient;

    await identitySteps(platform).deleteIdentity(CALLER);

    expect(deleteUser).toHaveBeenCalledWith(CALLER, false);
  });

  it('counts an identity the platform has never heard of as gone', async () => {
    const deleted = { data: {}, error: { message: 'User not found', status: ALREADY_GONE } };

    const answer = await identitySteps(client({ deleted })).deleteIdentity(CALLER);

    expect(answer).toEqual({ ok: true, value: undefined });
  });

  it('answers what the platform said where it kept the identity', async () => {
    const deleted = { data: {}, error: { message: 'Service unavailable', status: 503 } };

    const answer = await identitySteps(client({ deleted })).deleteIdentity(CALLER);

    expect(answer).toEqual({ ok: false, error: 'Service unavailable' });
  });
});
