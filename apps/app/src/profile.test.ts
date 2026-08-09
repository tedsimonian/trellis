import type { Session } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { ensureProfile, readDeviceRegion, type EnsureProfileArgs } from './profile';

/**
 * A session shaped like the one Supabase returns after a Google sign-in.
 *
 * Only the two fields this module reads are real. The cast is deliberate and
 * local: building an entire `Session` would be twenty fields of noise, none of
 * which the behaviour under test can see.
 *
 * @param provider - What `app_metadata.provider` should say, if anything.
 * @returns A session good enough for `ensureProfile`.
 */
function sessionFrom(provider: string | undefined): Session {
  return {
    user: { id: 'e6f0a1c2-0000-4000-8000-000000000001', app_metadata: { provider } },
  } as Session;
}

/** Records every call, so a test can assert on what was sent as well as on what came back. */
function recorder(error: { message: string } | null = null) {
  const calls: EnsureProfileArgs[] = [];
  return {
    calls,
    call: (args: EnsureProfileArgs) => {
      calls.push(args);
      return Promise.resolve({ error });
    },
  };
}

describe('ensureProfile', () => {
  it('creates the profile row for the signed-in gardener', async () => {
    const rpc = recorder();

    const outcome = await ensureProfile(rpc.call, sessionFrom('google'));

    expect(outcome).toStrictEqual({ kind: 'ready' });
    expect(rpc.calls).toHaveLength(1);
  });

  it('never sends an id, because the database keys the row from the session itself', async () => {
    const rpc = recorder();

    await ensureProfile(rpc.call, sessionFrom('google'));

    // The whole point of the RPC. A client that chose the id could choose one
    // that no row level security policy matches, and the row would go quiet.
    expect(Object.keys(rpc.calls[0] ?? {})).toStrictEqual(['p_timezone', 'p_locale', 'p_provider']);
  });

  it('sends the region the phone reports rather than a substituted one', async () => {
    const rpc = recorder();
    const region = readDeviceRegion();

    await ensureProfile(rpc.call, sessionFrom('google'));

    expect(rpc.calls[0]?.p_timezone).toBe(region.timezone);
    expect(rpc.calls[0]?.p_locale).toBe(region.locale);
  });

  it('sends the provider the session names, so the sticky first provider is the real one', async () => {
    const rpc = recorder();

    await ensureProfile(rpc.call, sessionFrom('apple'));

    expect(rpc.calls[0]?.p_provider).toBe('apple');
  });

  it('refuses a session that names no provider instead of guessing one', async () => {
    const rpc = recorder();

    const outcome = await ensureProfile(rpc.call, sessionFrom(undefined));

    expect(outcome.kind).toBe('failed');
    expect(rpc.calls).toStrictEqual([]);
  });

  it('reports the words the database itself used when the write fails', async () => {
    const rpc = recorder({ message: 'ensure_profile needs a signed-in caller' });

    const outcome = await ensureProfile(rpc.call, sessionFrom('google'));

    expect(outcome).toStrictEqual({
      kind: 'failed',
      message: 'ensure_profile needs a signed-in caller',
    });
  });

  it('is safe to call on every sign-in, because the second call sends the same thing', async () => {
    const rpc = recorder();

    await ensureProfile(rpc.call, sessionFrom('google'));
    await ensureProfile(rpc.call, sessionFrom('google'));

    // Idempotence is the database's job, not this module's: `ensure_profile`
    // inserts nothing the second time. What the app owes is a call that says
    // exactly the same thing twice, so the second one cannot rewrite the first.
    expect(rpc.calls[1]).toStrictEqual(rpc.calls[0]);
  });
});

describe('readDeviceRegion', () => {
  it('names an IANA zone and a locale tag', () => {
    const { timezone, locale } = readDeviceRegion();

    expect(timezone).not.toBe('');
    expect(locale).not.toBe('');
  });
});
