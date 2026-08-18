import { describe, expect, it } from 'vitest';

import { settleHandset, type ClaimSteps } from './claim';
import { claimedBy, withSpaceIdentity, NO_LEDGER, type GardenLedger } from './identities';

/**
 * Whose garden the copy on this handset is, which is the question asked before
 * anything on the device is read.
 *
 * Two of the three answers are ordinary and the third is the one this exists
 * for: a handset that already holds a garden, signing in as somebody else. It is
 * not a hypothetical. A sign-out that could not reach the network leaves every
 * device key exactly where it was, and the next gardener to sign in on that
 * phone is a different person.
 */

/** Two gardeners, as their auth users are identified. */
const GARDENER_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const GARDENER_B = 'bbbbbbbb-0000-4000-8000-000000000002';

/** What `create_garden` answered with for the one space on this phone. */
const MINTED = {
  space: '0f5f4d4a-0000-4000-8000-000000000001',
  containers: { 'space-1-bed': '0f5f4d4a-0000-4000-8000-000000000002' },
};

/** A device holding a ledger, and a note of what was done to it. */
interface Handset {
  readonly steps: ClaimSteps;
  /** Whether everything the last gardener told this phone was thrown away. */
  forgotten: () => boolean;
  /** What the ledger holds now. */
  held: () => GardenLedger;
}

/** One phone, holding whatever it was handed. */
function handsetHolding(ledger: GardenLedger): Handset {
  let held = ledger;
  let forgotten = false;
  return {
    steps: {
      readLedger: () => Promise.resolve(held),
      forgetGardener: () => {
        forgotten = true;
        held = NO_LEDGER;
        return Promise.resolve(null);
      },
      claim: (profile: string) => {
        held = claimedBy(held, profile);
        return Promise.resolve(null);
      },
    },
    forgotten: () => forgotten,
    held: () => held,
  };
}

describe('settleHandset', () => {
  it('keeps the garden of the gardener signing in', async () => {
    const phone = handsetHolding(
      withSpaceIdentity(claimedBy(NO_LEDGER, GARDENER_A), 'space-1', MINTED),
    );

    expect(await settleHandset(phone.steps, GARDENER_A)).toBe('kept');
    expect(phone.forgotten()).toBe(false);
    expect(phone.held().spaces).toStrictEqual({ 'space-1': MINTED });
  });

  it('keeps a garden nobody has claimed, and claims it', async () => {
    // A fresh install, and every copy written before the ledger recorded an
    // owner. Throwing one away would lose a garden that may exist nowhere else,
    // which is worse than the one case claiming guards against.
    const phone = handsetHolding(withSpaceIdentity(NO_LEDGER, 'space-1', MINTED));

    expect(await settleHandset(phone.steps, GARDENER_A)).toBe('kept');
    expect(phone.forgotten()).toBe(false);
    expect(phone.held().profile).toBe(GARDENER_A);
    expect(phone.held().spaces).toStrictEqual({ 'space-1': MINTED });
  });

  it('clears a garden another gardener left on this phone', async () => {
    const phone = handsetHolding(
      withSpaceIdentity(claimedBy(NO_LEDGER, GARDENER_A), 'space-1', MINTED),
    );

    expect(await settleHandset(phone.steps, GARDENER_B)).toBe('cleared');
    expect(phone.forgotten()).toBe(true);
    // Nothing of the first gardener's is left, and the handset now says whose
    // it is, so the read that follows starts from nothing rather than from a
    // garden it would have to tell apart.
    expect(phone.held()).toStrictEqual(claimedBy(NO_LEDGER, GARDENER_B));
  });

  it('claims a handset that holds nothing at all', async () => {
    const phone = handsetHolding(NO_LEDGER);

    expect(await settleHandset(phone.steps, GARDENER_A)).toBe('kept');
    expect(phone.held()).toStrictEqual(claimedBy(NO_LEDGER, GARDENER_A));
  });
});
