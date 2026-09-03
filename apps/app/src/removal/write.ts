import type { SignOutOutcome } from '../sign-out';

import type { Removal } from './ask';
import { SIGN_IN_STAYED } from './copy';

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
 * The calls arrive as arguments rather than being reached for, which is the
 * split `profile.ts` and `sign-out.ts` already keep: the rule can then be driven
 * without a Supabase client or a React Native runtime behind it, and
 * `post-removal.ts` is the wiring with no decision in it.
 */

/** What one of the writes answered, in the shape PostgREST resolves to. */
export interface RemovalCallAnswer {
  readonly error: { readonly message: string } | null;
}

/** Deletes the gardener's own profile and everything under it. */
export type PurgeAccountCall = () => PromiseLike<RemovalCallAnswer>;

/** Takes the gardener's sign-in identity away, through the engine. */
export type DeleteIdentityCall = () => PromiseLike<RemovalCallAnswer>;

/** Puts one garden space behind the gardener. */
export type ArchiveSpaceCall = (spaceId: string) => PromiseLike<RemovalCallAnswer>;

/** Takes one container out, and the plants standing in it with it. */
export type ArchiveContainerCall = (
  containerId: string,
  on: string,
) => PromiseLike<RemovalCallAnswer>;

/** Takes one plant out. */
export type RemovePlantingCall = (plantingId: string, on: string) => PromiseLike<RemovalCallAnswer>;

/** Ends the session and forgets the Google account. */
export type EndSessionCall = () => PromiseLike<SignOutOutcome>;

/** Clears everything this phone holds for the gardener who is leaving. */
export type ForgetGardenerCall = () => PromiseLike<unknown>;

/** Every call the four callers make between them. */
export interface RemovalSteps {
  readonly purgeAccount: PurgeAccountCall;
  readonly deleteIdentity: DeleteIdentityCall;
  readonly archiveSpace: ArchiveSpaceCall;
  readonly archiveContainer: ArchiveContainerCall;
  readonly removePlanting: RemovePlantingCall;
  readonly endSession: EndSessionCall;
  readonly forgetGardener: ForgetGardenerCall;
}

/**
 * Something the act could not finish, which the gardener cannot put right.
 *
 * **A note is not a failure, and the difference is whether there is anything to
 * press.** `sign-out.ts` drew that line first: a session that refused is a
 * failure, because the gardener is still signed in and the control is the retry,
 * while an account that stayed cached comes back as a note on an outcome that
 * succeeded, because there is nothing to press. This is that same line drawn one
 * act along, where it costs more to get wrong.
 *
 * Deleting an account is two writes to two services and the first can land while
 * the second does not. Once the purge has landed the account no longer exists,
 * so *Keep my account* is a lie, a second press is a request made with a session
 * belonging to nobody, and on a build carrying no engine address that press can
 * never work however many times it is made. So the act finishes, and what is
 * still standing is said once on the screen the gardener lands on.
 */
export interface RemovalNote {
  /** What is still here, in the gardener's own words. */
  readonly sentence: string;
  /** Why, for the log. No code reaches a surface. */
  readonly reason: string;
}

/**
 * What the act did.
 *
 * The gardener is not asked anything on the way through, so this reports rather
 * than branches: it happened, or nothing happened at all.
 *
 * `failed` means nothing was written and everything the gardener had is exactly
 * as it was, which is the one state a retry is honest about.
 */
export type RemovalOutcome =
  | { readonly kind: 'removed'; readonly note: RemovalNote | null }
  | { readonly kind: 'failed'; readonly reason: string };

/**
 * What is said in the log when a call threw something that is not an error.
 *
 * No code reaches the surface, so this is never drawn: the failure card says
 * what is still there in the gardener's own words, and the reason is read in
 * `adb logcat`. See `apps/app/src/log.ts`.
 */
export const UNKNOWN_REASON = 'The account answered with something I do not recognise.';

/**
 * Reads one call's answer, whichever of the two ways it reported a failure.
 *
 * Supabase resolves to `{ error }` when the database refuses and throws when it
 * cannot be reached at all, and both are the same answer here: nothing was
 * deleted. `post-removal.ts` puts the engine's own refusal into the same shape,
 * so this reads one answer rather than two.
 *
 * @param call - The call to make.
 * @returns What happened, where a failure means this call wrote nothing.
 */
async function answered(call: () => PromiseLike<RemovalCallAnswer>): Promise<RemovalOutcome> {
  try {
    const { error } = await call();
    if (error === null) return { kind: 'removed', note: null };
    return { kind: 'failed', reason: error.message };
  } catch (error: unknown) {
    return {
      kind: 'failed',
      reason: error instanceof Error ? error.message : UNKNOWN_REASON,
    };
  }
}

/**
 * Deletes the account, then the sign-in identity, then lets this handset go.
 *
 * In that order, and each half only where the one before it really happened.
 *
 * **The purge is first because it is the only one the gardener could ever do.**
 * `purge_profile` is granted to the signed-in gardener alone and checks the
 * caller against the profile it was named, so an identity deleted first would
 * leave a garden in the database with nobody able to sign in and reach it, and
 * nothing anywhere able to delete it. The engine's route refuses while a profile
 * is still there, so that order is a property rather than a convention.
 *
 * **The identity is second because a deletion that leaves it is not one.**
 * The captain settled that on 25 August 2026: signing in again under a live
 * identity handed the same person a new empty profile, so the confirmation
 * screen's own promise was untrue.
 *
 * **An identity that stayed does not stop the act, and that is the change of
 * 3 September 2026.** It stopped it until that day, with a card offering the
 * gardener another press, and the captain met the one build on which that press
 * could never work: `EXPO_PUBLIC_ENGINE_URL` reached the build environments on
 * 3 September 2026 and not before, so an app installed earlier carries no engine
 * address, the call answers without a request leaving the phone, and pressing
 * again answers the same way for ever. Reaching for a retry was the wrong shape
 * whichever build it ran on, though: by then the purge has landed, so *Keep my
 * account* names an account that no longer exists, and a second press asks the
 * engine with a session belonging to nobody. What is left is a fact rather than
 * an offer, and it travels as a `RemovalNote`.
 *
 * The cost of that is stated rather than hidden: an engine that refused for a
 * reason a second press really would have cleared now leaves a sign-in identity
 * standing with no profile behind it, and no gardener-facing path can reach it.
 * That is a sweep on the engine's side rather than a control on this screen.
 *
 * **The session is last, and it cannot fail this act.** By the time it runs
 * there is no account, so there is nothing left to press and nothing to retry:
 * what `performSignOut` reports is a note about this handset. This handset is
 * then let go of whatever that note said, which is where an account deletion
 * parts from an ordinary sign-out. A sign-out that could not end the session
 * leaves the device alone on purpose, because the gardener is still signed in
 * and it is still their garden; here the account behind the session has gone, so
 * a refusal is a token with nobody behind it and leaving the season, the answers
 * and the identities on the phone would show the next person to sign in a garden
 * whose owner no longer exists. That argument does not read the identity call at
 * all, which is why the sign-out runs whichever way that one answered.
 *
 * @param steps - The calls.
 * @returns What happened.
 */
async function deleteAccount(steps: RemovalSteps): Promise<RemovalOutcome> {
  const purged = await answered(steps.purgeAccount);
  if (purged.kind === 'failed') return purged;
  const identity = await answered(steps.deleteIdentity);
  await steps.endSession();
  await steps.forgetGardener();
  if (identity.kind === 'failed') {
    return { kind: 'removed', note: { sentence: SIGN_IN_STAYED, reason: identity.reason } };
  }
  return { kind: 'removed', note: null };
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
