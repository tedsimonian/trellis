import { err, ok } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { ACCOUNT_STILL_HERE, removeIdentity, type IdentityRemovalSteps } from './remove.js';

/**
 * The order an account leaves in, which is the whole of what this rule decides.
 *
 * Every one of these cases is about the same claim: after this act there is no
 * way back in, and nothing is reported as done that was not done.
 */

/** The identity the session names in these cases. */
const CALLER = '11111111-1111-4111-8111-111111111111';

/** What a session that has gone stale says. */
const STALE = 'That session has expired.';

/**
 * The three calls, each answering what a case asks it to.
 *
 * @param over - What to answer instead of the defaults, which are a good
 *   session, a profile that has already gone and a deletion that lands.
 * @returns The steps, as spies.
 */
function steps(over: Partial<IdentityRemovalSteps> = {}) {
  return {
    readCaller: vi.fn(() => Promise.resolve(ok(CALLER))),
    accountIsStillHere: vi.fn(() => Promise.resolve(ok(false))),
    deleteIdentity: vi.fn(() => Promise.resolve(ok(undefined))),
    ...over,
  } satisfies IdentityRemovalSteps;
}

describe('taking a sign-in identity away', () => {
  it('takes it, once the product has let go of the profile under it', async () => {
    const calls = steps();

    const removal = await removeIdentity(calls, 'a-good-session');

    expect(removal).toEqual({ kind: 'deleted' });
    expect(calls.deleteIdentity).toHaveBeenCalledWith(CALLER);
  });

  it('takes away the identity the session names, and nothing a request could name', async () => {
    const calls = steps();

    await removeIdentity(calls, 'a-good-session');

    expect(calls.readCaller).toHaveBeenCalledWith('a-good-session');
    expect(calls.accountIsStillHere).toHaveBeenCalledWith(CALLER);
    expect(calls.deleteIdentity).toHaveBeenCalledWith(CALLER);
  });

  it('refuses where the request carried no session the platform recognises', async () => {
    const calls = steps({ readCaller: vi.fn(() => Promise.resolve(err(STALE))) });

    const removal = await removeIdentity(calls, 'a-stale-session');

    expect(removal).toEqual({ kind: 'refused', because: 'no_session', reason: STALE });
    expect(calls.deleteIdentity).not.toHaveBeenCalled();
  });

  it('refuses while the product still holds a profile for that identity', async () => {
    const calls = steps({ accountIsStillHere: vi.fn(() => Promise.resolve(ok(true))) });

    const removal = await removeIdentity(calls, 'a-good-session');

    expect(removal).toEqual({
      kind: 'refused',
      because: 'the_account_is_still_here',
      reason: ACCOUNT_STILL_HERE,
    });
    expect(calls.deleteIdentity).not.toHaveBeenCalled();
  });

  it('refuses where it could not be asked, rather than guessing the profile has gone', async () => {
    const calls = steps({
      accountIsStillHere: vi.fn(() => Promise.resolve(err('No route to the database.'))),
    });

    const removal = await removeIdentity(calls, 'a-good-session');

    expect(removal).toEqual({
      kind: 'refused',
      because: 'the_product_could_not_be_asked',
      reason: 'No route to the database.',
    });
    expect(calls.deleteIdentity).not.toHaveBeenCalled();
  });

  it('says the identity is still there where the platform kept it', async () => {
    const calls = steps({
      deleteIdentity: vi.fn(() => Promise.resolve(err('The platform is down.'))),
    });

    const removal = await removeIdentity(calls, 'a-good-session');

    expect(removal).toEqual({
      kind: 'refused',
      because: 'the_platform_kept_it',
      reason: 'The platform is down.',
    });
  });
});
