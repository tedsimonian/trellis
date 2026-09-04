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
 * `post-removal.ts` is the wiring with no decision in it. Leaving the one
 * sentence the sign-in screen says is one of those calls for the same reason,
 * even though it writes nothing to any service: what makes it worth doing here
 * rather than in the caller is *when* it happens, and only this file decides the
 * order.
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

/**
 * Leaves the one sentence the screen this act lands on will say.
 *
 * A call rather than an import, which is the split every other line of this file
 * keeps: the rule can then be driven with nothing behind it, and
 * `post-removal.ts` is where it meets `sign-in/landing-note.ts`.
 *
 * It is synchronous and answers nothing, because leaving a sentence cannot fail
 * and there is no second thing to learn from it.
 */
export type LeaveNoteCall = (sentence: string) => void;

/** Every call the four callers make between them. */
export interface RemovalSteps {
  readonly purgeAccount: PurgeAccountCall;
  readonly deleteIdentity: DeleteIdentityCall;
  readonly archiveSpace: ArchiveSpaceCall;
  readonly archiveContainer: ArchiveContainerCall;
  readonly removePlanting: RemovePlantingCall;
  readonly leaveNote: LeaveNoteCall;
  readonly endSession: EndSessionCall;
  readonly forgetGardener: ForgetGardenerCall;
}

/**
 * What the act did.
 *
 * The gardener is not asked anything on the way through, so this reports rather
 * than branches: it happened, or nothing happened at all.
 *
 * `failed` means nothing was written and everything the gardener had is exactly
 * as it was, which is the one state a retry is honest about.
 *
 * **A note is not a failure, and the difference is whether there is anything to
 * press.** `sign-out.ts` drew that line first: a session that refused is a
 * failure, because the gardener is still signed in and the control is the retry,
 * while an account that stayed cached comes back as a note on an outcome that
 * succeeded, because there is nothing to press. This is that same line drawn one
 * act along, where it costs more to get wrong. Deleting an account is two writes
 * to two services and the first can land while the second does not; once the
 * purge has landed the account no longer exists, so *Keep my account* is a lie,
 * a second press is a request made with a session belonging to nobody, and on a
 * build carrying no engine address that press can never work however many times
 * it is made.
 *
 * **So the sentence does not travel back here, and that is the change of
 * 4 September 2026.** It did, and it was recorded once this had resolved, which
 * is far too late: the act ends the session on its way through, so the sign-in
 * screen has already mounted and already taken whatever was waiting by then. The
 * sentence is left by `leaveNote` in front of the call that ends the session
 * instead, and what comes back here is the reasons alone.
 */
export type RemovalOutcome =
  | {
      readonly kind: 'removed';
      /**
       * Everything the act could not finish, in the order it could not.
       *
       * For the log alone, and never drawn: no code reaches a surface, so the
       * one sentence a gardener reads was left by `leaveNote` on the way through
       * and each of these is the reason behind one of them. Empty on an act that
       * finished whole, which is every removal but an account and almost every
       * account.
       */
      readonly unfinished: readonly string[];
    }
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
 * What is written in the log when the sign-out's own sentence lost.
 *
 * A maintainer line rather than the sentence itself, because a log line is never
 * gardener prose; there are two sentences in the whole product that can reach
 * this band, so naming which of them was dropped is enough to identify it.
 *
 * It is written rather than the sentence being drawn because only one band is
 * said and the sign-in identity is the graver of the two facts; see
 * `sign-in/landing-note.ts`, which owns that precedence.
 */
export const HANDSET_NOTE_NOT_SAID =
  'The sign-out had a note about this handset, and the sign-in identity was said instead.';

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
    if (error === null) return { kind: 'removed', unfinished: [] };
    return { kind: 'failed', reason: error.message };
  } catch (error: unknown) {
    return {
      kind: 'failed',
      reason: error instanceof Error ? error.message : UNKNOWN_REASON,
    };
  }
}

/**
 * Reads whatever a call that cannot stop the act threw.
 *
 * @param error - Whatever was thrown.
 * @returns Its message, or the fallback that names nothing.
 */
function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : UNKNOWN_REASON;
}

/**
 * Ends the session and lets this handset go, whatever either of them says.
 *
 * **Neither call may stop the act, and that is why both are guarded.** By the
 * time this runs the purge has landed, so the account has gone and the screen
 * the gardener is standing on is about to close; a rejection thrown out of here
 * would reject out through `performRemoval` and leave that screen drawn as
 * working for ever, with no way off it and an account that no longer exists
 * behind it. A store that refused and a native call that threw are each a reason
 * for the log rather than a spinner with nobody behind it.
 *
 * **What the sign-out reports is read rather than discarded.** It answers with a
 * note of its own about this handset, and that note loses where the act has
 * already left one: only one band is drawn and the sign-in identity is the
 * graver fact, which `sign-in/landing-note.ts` is what enforces. The loser is
 * named for the log rather than dropped, because a sentence nobody sees and
 * nobody records is a sentence that was never written.
 *
 * @param steps - The calls.
 * @param aNoteIsWaiting - Whether the act has already left a sentence, which is
 *        what decides whether the sign-out's own could be said.
 * @returns Every reason that could not be said on a screen, in order.
 */
async function letThisHandsetGo(
  steps: RemovalSteps,
  aNoteIsWaiting: boolean,
): Promise<readonly string[]> {
  const unfinished: string[] = [];
  try {
    const signedOut = await steps.endSession();
    if (signedOut.kind === 'failed') unfinished.push(signedOut.message);
    else if (signedOut.note !== null && aNoteIsWaiting) unfinished.push(HANDSET_NOTE_NOT_SAID);
  } catch (error: unknown) {
    unfinished.push(reasonOf(error));
  }
  try {
    await steps.forgetGardener();
  } catch (error: unknown) {
    unfinished.push(reasonOf(error));
  }
  return unfinished;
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
 * an offer, and it is left for the screen the gardener lands on.
 *
 * The cost of that is stated rather than hidden: an engine that refused for a
 * reason a second press really would have cleared now leaves a sign-in identity
 * standing with no profile behind it, and no gardener-facing path can reach it.
 * That is a sweep on the engine's side rather than a control on this screen.
 *
 * **The sentence is left before the session ends, and that ordering is the whole
 * of whether it is ever read.** Ending the session is what replaces the screen:
 * `supabase.auth.signOut` tells its subscribers before it resolves, so
 * `useSession` has already answered null, the sign-in screen has already mounted
 * and it has already taken whatever was waiting by the time this function
 * returns. Leaving the sentence afterwards therefore said nothing to anybody and
 * left it in module state for whichever sign-in screen mounted next, out of
 * context. So `leaveNote` runs between the identity call and the sign-out, which
 * is the last moment the screen it is for has not been drawn yet.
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
  if (identity.kind === 'failed') steps.leaveNote(SIGN_IN_STAYED);

  const handset = await letThisHandsetGo(steps, identity.kind === 'failed');
  if (identity.kind === 'failed') {
    return { kind: 'removed', unfinished: [identity.reason, ...handset] };
  }
  return { kind: 'removed', unfinished: handset };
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
