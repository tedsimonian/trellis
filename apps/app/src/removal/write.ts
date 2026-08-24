import type { SignOutOutcome } from '../sign-out';

import type { Removal } from './ask';

/**
 * The act itself: the account is told, and only then is anything let go of.
 *
 * **A destructive act is never queued, and this is the one write in the product
 * that is not.** Every other answer is true on the device and sent afterwards,
 * because a garden is a place with no signal in it. `component-confirm-destructive.html`
 * refuses that here in as many words: a deletion that stands on the phone and
 * has not reached the account is a garden that comes back on the next handset,
 * and a gardener who watched their bed disappear would meet it again.
 *
 * So the screen waits on the write, and a failure leaves everything exactly
 * where it was. That is why nothing in this file touches the season: the rule
 * decides what the account said, and `use-removal.ts` folds the garden only
 * once it said yes.
 *
 * The four calls arrive as arguments rather than being reached for, which is the
 * split `profile.ts` and `sign-out.ts` already keep: the rule can then be driven
 * without a Supabase client or a React Native runtime behind it, and
 * `post-removal.ts` is the wiring with no decision in it.
 */

/** What one of the four writes answered, in the shape PostgREST resolves to. */
export interface RemovalCallAnswer {
  readonly error: { readonly message: string } | null;
}

/** Deletes the gardener's own account and everything under it. */
export type PurgeAccountCall = () => PromiseLike<RemovalCallAnswer>;

/** Puts one garden space behind the gardener. */
export type ArchiveSpaceCall = (spaceId: string) => PromiseLike<RemovalCallAnswer>;

/** Takes one container out, and the plants standing in it with it. */
export type ArchiveContainerCall = (
  containerId: string,
  on: string,
) => PromiseLike<RemovalCallAnswer>;

/** Takes one plant out. */
export type RemovePlantingCall = (
  plantingId: string,
  on: string,
) => PromiseLike<RemovalCallAnswer>;

/** Ends the session, forgets the Google account and clears this handset. */
export type EndSessionCall = () => PromiseLike<SignOutOutcome>;

/** The five calls the four callers make between them. */
export interface RemovalSteps {
  readonly purgeAccount: PurgeAccountCall;
  readonly archiveSpace: ArchiveSpaceCall;
  readonly archiveContainer: ArchiveContainerCall;
  readonly removePlanting: RemovePlantingCall;
  readonly endSession: EndSessionCall;
}

/**
 * What the act did.
 *
 * Two answers and no third. The gardener is not asked anything on the way
 * through, so a removal either happened or it did not, which is the same shape
 * `SignOutOutcome` takes and for the same reason.
 */
export type RemovalOutcome =
  | { readonly kind: 'removed' }
  | { readonly kind: 'failed'; readonly reason: string };

/**
 * What is said in the log when the client threw something that is not an error.
 *
 * No code reaches the surface, so this is never drawn: the failure card says the
 * thing is still there in the gardener's own words, and the reason is read in
 * `adb logcat`. See `apps/app/src/log.ts`.
 */
export const UNKNOWN_REASON = 'The account answered with something I do not recognise.';

/**
 * Reads one call's answer, whichever of the two ways it reported a failure.
 *
 * Supabase resolves to `{ error }` when the database refuses and throws when it
 * cannot be reached at all, and both are the same answer here: nothing was
 * deleted.
 *
 * @param call - The call to make.
 * @returns What happened.
 */
async function answered(call: () => PromiseLike<RemovalCallAnswer>): Promise<RemovalOutcome> {
  try {
    const { error } = await call();
    return error === null ? { kind: 'removed' } : { kind: 'failed', reason: error.message };
  } catch (error: unknown) {
    return { kind: 'failed', reason: error instanceof Error ? error.message : UNKNOWN_REASON };
  }
}

/**
 * Deletes the account, and then ends the session it was signed in with.
 *
 * In that order, and the second half only where the first one really happened.
 * A purge that was refused leaves the gardener signed in with everything they
 * had, which is what the failure card in front of them says; signing them out
 * first would land them on the sign-in screen with an account that is still
 * there and nothing on any surface to say so.
 *
 * The session half cannot fail this act. By the time it runs the account is
 * gone, so there is nothing left to press and nothing to retry: what
 * `performSignOut` reports is a note about this handset rather than about the
 * gardening information, and the next sign-in cannot restore any of it. It is
 * still awaited, because the third act of that sign-out is what clears the
 * season, the answer log and the identities this phone is holding for somebody
 * who no longer exists.
 *
 * @param steps - The calls.
 * @returns What happened.
 */
async function deleteAccount(steps: RemovalSteps): Promise<RemovalOutcome> {
  const purged = await answered(steps.purgeAccount);
  if (purged.kind === 'failed') return purged;
  await steps.endSession();
  return { kind: 'removed' };
}

/**
 * Tells the account what the gardener has just taken out.
 *
 * @param steps - The calls.
 * @param removal - What is going.
 * @param on - The day it happened, as an instant.
 * @returns What happened.
 */
export async function performRemoval(
  steps: RemovalSteps,
  removal: Removal,
  on: string,
): Promise<RemovalOutcome> {
  if (removal.kind === 'account') return deleteAccount(steps);
  if (removal.kind === 'space') return answered(() => steps.archiveSpace(removal.spaceId));
  if (removal.kind === 'container') {
    return answered(() => steps.archiveContainer(removal.containerId, on));
  }
  return answered(() => steps.removePlanting(removal.plantingId, on));
}
