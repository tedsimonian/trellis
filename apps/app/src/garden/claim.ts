import { belongsTo, type GardenLedger } from './identities';

/**
 * Settling whose garden this handset holds, before anything reads one.
 *
 * A phone holds a whole garden: the season the tabs are drawn from, the answers
 * the gardener has given, what they own, and the ledger naming the rows behind
 * it. None of it says who it belongs to on its own, and a sign-out is the only
 * thing that has ever cleared it. A sign-out that could not reach the network,
 * a storage restored onto a second handset, or an account switched by somebody
 * else all end the same way: one gardener signing in and being shown another's
 * garden.
 *
 * So the ledger records the gardener whose garden it names, and this is the one
 * question asked of it. It runs above every provider that reads the device,
 * because clearing storage under a provider that has already read it leaves the
 * wrong garden in memory for the rest of the session.
 *
 * The rules are here and the three acts are passed in, which is the split
 * `profile.ts`, `sign-out.ts`, `record/send.ts` and `onboarding/publish.ts` all
 * keep.
 */

/** What settling the handset did. */
export type ClaimOutcome =
  /** The garden on this handset is this gardener's, and now says so. */
  | 'kept'
  /** It was somebody else's, so nothing of theirs is left on this phone. */
  | 'cleared';

/** Everything this needs from the device. */
export interface ClaimSteps {
  /** What the ledger holds now. */
  readonly readLedger: () => PromiseLike<GardenLedger>;
  /**
   * Clears everything the last gardener told this phone.
   *
   * The same act signing out performs, and written not to reject for the same
   * reason: `device-keys.ts` already swallows a store that refuses one key.
   */
  readonly forgetGardener: () => PromiseLike<unknown>;
  /** Writes down that this handset's garden is one gardener's own. */
  readonly claim: (profile: string) => PromiseLike<unknown>;
}

/**
 * Settles whose garden this handset holds.
 *
 * All three acts are written not to reject, because there is no screen up yet
 * to say anything on. A device that cannot answer therefore reads as one
 * holding nothing, which is what every store in this app does with a value it
 * cannot read, and it is safe in both directions here: the garden is claimed
 * rather than cleared, and a gardener whose own copy is unreadable is about to
 * be given the one the database holds anyway.
 *
 * @param steps - The read, the clear and the write.
 * @param profile - The signed-in gardener, which is their auth user's id.
 * @returns Whether the garden on this phone was kept or cleared.
 */
export async function settleHandset(steps: ClaimSteps, profile: string): Promise<ClaimOutcome> {
  const ledger = await steps.readLedger();
  if (belongsTo(ledger, profile)) {
    await steps.claim(profile);
    return 'kept';
  }
  await steps.forgetGardener();
  await steps.claim(profile);
  return 'cleared';
}
