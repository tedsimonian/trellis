import type { MintedGarden } from '@trellis/db/garden';
import type { GardenSpace } from '@trellis/domain';

import { plantingIdentityFor } from '../garden/identities';
import { mintedForSpace, type SpaceIdentitySteps } from '../garden/space-identity';
import type { SignOutOutcome } from '../sign-out';

import type { Removal } from './ask';
import { SIGN_IN_STAYED } from './copy';
import { isTheOnlySpace } from './gone';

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

/**
 * Puts one garden space behind the gardener.
 *
 * The identifier is the row the account holds and never the one this handset
 * knows the bed by, which is what `archive_garden_space` declares its parameter
 * as: a `uuid`. The same is true of the two below it, and `performRemoval` is
 * where the two identity spaces are told apart.
 */
export type ArchiveSpaceCall = (space: string) => PromiseLike<RemovalCallAnswer>;

/** Takes one container out, and the plants standing in it with it. */
export type ArchiveContainerCall = (
  container: string,
  on: string,
) => PromiseLike<RemovalCallAnswer>;

/** Takes one plant out. */
export type RemovePlantingCall = (planting: string, on: string) => PromiseLike<RemovalCallAnswer>;

/**
 * Hands the whole departure over: the session, this handset, and the sentence
 * about it.
 *
 * One call rather than two, and that is the change of 5 September 2026. This act
 * used to end the session through here and then clear the gardener's own device
 * keys itself, out of a second `try` block that ran whatever the first one had
 * done. `performSignOut` in `../sign-out.ts` already owned that same pair under
 * a rule of its own, so there were two owners and two rules, and they disagreed
 * about the one case that matters: a sign-out whose wait ran out has not
 * released the session, and clearing the keys there is what drew the setting-up
 * screen over a garden that had just been deleted. There is one owner now, and
 * `performSignOut` states the ordering and the gate.
 */
export type EndSessionCall = () => PromiseLike<SignOutOutcome>;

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

/**
 * Every call the four callers make between them.
 *
 * It carries the calls that name a bed as well as the calls that take one out,
 * because naming it is the first half of every removal but the account's; see
 * `performRemoval`. It is the same set `publish-edit.ts` and
 * `publish-planting.ts` each carry for the same reason, and it is stated by
 * extending `SpaceIdentitySteps` rather than by listing the four again.
 */
export interface RemovalSteps extends SpaceIdentitySteps {
  readonly purgeAccount: PurgeAccountCall;
  readonly deleteIdentity: DeleteIdentityCall;
  readonly archiveSpace: ArchiveSpaceCall;
  readonly archiveContainer: ArchiveContainerCall;
  readonly removePlanting: RemovePlantingCall;
  readonly leaveNote: LeaveNoteCall;
  readonly endSession: EndSessionCall;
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
 * What is written in the log when the account holds no bed this handset can name.
 *
 * For the log alone, like every other reason here: the card says the thing is
 * still there in the gardener's own words. It is one line for both ways naming
 * comes up empty, because they are the same fact about this handset and have the
 * same way out. The ledger does not hold the bed, and the account was asked and
 * answered to no row it could be recognised as; `garden/catch-up.ts` runs when
 * the day turns over and when the app comes back to the gardener's hand, so the
 * press really is worth making again. A read the account refused never reaches
 * this at all: it throws out of `mintedForSpace`, and `guarded` carries the
 * database's own message instead.
 */
export const THE_BED_IS_NOT_NAMED =
  'The account holds no bed I can name for that space, so nothing was taken out.';

/**
 * What is written in the log when the bed is named and the thing in it is not.
 *
 * A different fact from the one above and a different way out, which is why it
 * is a line of its own: the account really does hold this bed, and the ledger
 * entry for it was written before the containers or the plants travelled with
 * the identities. `identities.ts` says what such an entry means. There is
 * nothing a later run can catch up, so the honest answer is the failure card
 * and a line naming which half was missing.
 */
export const THE_THING_IN_THE_BED_IS_NOT_NAMED =
  'The account names that bed and not the thing being taken out of it, so nothing was taken out.';

/**
 * What is written in the log when the act would have taken the last bed.
 *
 * **The refusal is here because it is nowhere else, and the account is where it
 * ought to be.** `archive_container` refuses the last live container in a bed by
 * name, and `archive_garden_space` beside it refuses nothing at all: it archives
 * whatever space it is handed. The device has always refused the same act, in
 * `withoutRemoved`, and it refuses it *after* this call has been made, so the
 * account would have put the bed beyond reach and the phone would have handed
 * the same garden back. The gardener then watches the screen close onto a bed
 * that is still there, and meets a garden with no space in it on the next
 * handset.
 *
 * It was reachable before the identifier fix above on exactly the handsets that
 * fix is about the other way round: a garden restored from the account carries
 * the account's own uuids, so `archive_garden_space` accepted them and the last
 * bed really did go. Naming the bed correctly is what makes it reachable
 * everywhere, so the two land together.
 *
 * A line for the log, like every other reason here. What the gardener reads is
 * the failure card, and `removal/ask.ts` is what gives that card the row's own
 * sentence for this case rather than the one about signal, because this is a
 * refusal no amount of signal clears.
 */
export const THE_LAST_BED_STAYS =
  'That is the only garden space this handset holds, so nothing was taken out.';

/**
 * The garden the thing being taken out stands in.
 *
 * The spaces and the cell, which is the pair naming a bed needs: the ledger
 * answers for a garden this handset wrote, and a garden it did not is recognised
 * by four columns of which the climate cell is one. It is the same pair
 * `publish-edit.ts` carries as `EditsToWrite`, for the same reason.
 *
 * The season itself is deliberately not handed over. This file decides what the
 * account is told and touches nothing the gardener holds; see the note at the
 * top.
 */
export interface RemovalGarden {
  readonly spaces: readonly GardenSpace[];
  readonly cellKey: string;
}

/** The three removals that take one thing out of a garden that stays. */
type OneThing = Exclude<Removal, { readonly kind: 'account' }>;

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
 * Reads what the departure reported, as reasons for the log.
 *
 * Pure, so the reading is one thing and the call is another: what a sign-out
 * says is a fact about its own outcome, and only the caller knows whether a
 * sentence was already waiting when it ran.
 *
 * **What the sign-out reports is read rather than discarded.** It answers with a
 * note of its own about this handset, and that note loses where the act has
 * already left one: only one band is drawn and the sign-in identity is the
 * graver fact, which `sign-in/landing-note.ts` is what enforces. The loser is
 * named for the log rather than dropped, because a sentence nobody sees and
 * nobody records is a sentence that was never written.
 *
 * @param signedOut - What the departure answered.
 * @param aNoteIsWaiting - Whether the act has already left a sentence, which is
 *        what decides whether the sign-out's own could be said.
 * @returns Every reason that could not be said on a screen.
 */
function reasonsFrom(signedOut: SignOutOutcome, aNoteIsWaiting: boolean): readonly string[] {
  if (signedOut.kind === 'failed') return [signedOut.message];
  if (signedOut.note !== null && aNoteIsWaiting) return [HANDSET_NOTE_NOT_SAID];
  return [];
}

/**
 * Hands the departure over, and lets nothing it says stop the act.
 *
 * **It may not stop the act, and that is why it is guarded.** By the time this
 * runs the purge has landed, so the account has gone and the screen the gardener
 * is standing on is about to close; a rejection thrown out of here would reject
 * out through `performRemoval` and leave that screen drawn as working for ever,
 * with no way off it and an account that no longer exists behind it. A native
 * call that threw is a reason for the log rather than a spinner with nobody
 * behind it.
 *
 * **It is one call rather than two, and this act adds nothing after it.** It
 * ended the session here and then cleared the gardener's own device keys itself
 * until 5 September 2026, out of a second `try` block that ran whatever the
 * first one had done; see `EndSessionCall` above for what that cost. Whether
 * anything of the gardener's may be let go of is settled by whether the session
 * was really released, `performSignOut` is where that is stated, and it is the
 * only place that reads it.
 *
 * @param steps - The calls.
 * @param aNoteIsWaiting - Whether the act has already left a sentence.
 * @returns Every reason that could not be said on a screen, in order.
 */
async function handOverTheDeparture(
  steps: RemovalSteps,
  aNoteIsWaiting: boolean,
): Promise<readonly string[]> {
  try {
    return reasonsFrom(await steps.endSession(), aNoteIsWaiting);
  } catch (error: unknown) {
    return [reasonOf(error)];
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
 * **The departure is last, and it cannot fail this act.** By the time it runs
 * there is no account, so there is nothing left to press and nothing to retry:
 * what `performSignOut` reports is a note about this handset. It runs whichever
 * way the identity call answered, because the argument for ending the session
 * does not read that call at all.
 *
 * **What it does with this phone is its own, and this act adds nothing after
 * it.** This file ran a second call of its own until 5 September 2026, clearing
 * the gardener's device keys once the purge had landed whatever the sign-out had
 * said, on the reading that the account behind the session has gone so a garden
 * left on the phone belongs to nobody. That reading is right about a session
 * that was refused and wrong about one that is merely still held: the wait
 * budget releases this act after ten seconds and cancels nothing, so auth-js is
 * still inside `admin.signOut` and has not removed the session, and clearing the
 * keys there left the app reading no season off the device and no spaces off the
 * purged account, which is the setting-up screen drawn over a garden that had
 * just been deleted. A gardener who deleted their account has to reach the
 * sign-in screen. So the rule is `performSignOut`'s single one, which is that
 * nothing of the gardener's is let go of while the session that reaches it is
 * still held, and what protects the next gardener where the keys stay is
 * `settleHandset` in `garden/claim.ts`, keyed on the auth user id.
 *
 * @param steps - The calls.
 * @returns What happened.
 */
async function deleteAccount(steps: RemovalSteps): Promise<RemovalOutcome> {
  const purged = await answered(steps.purgeAccount);
  if (purged.kind === 'failed') return purged;

  const identity = await answered(steps.deleteIdentity);
  if (identity.kind === 'failed') steps.leaveNote(SIGN_IN_STAYED);

  const handset = await handOverTheDeparture(steps, identity.kind === 'failed');
  if (identity.kind === 'failed') {
    return { kind: 'removed', unfinished: [identity.reason, ...handset] };
  }
  return { kind: 'removed', unfinished: handset };
}

/**
 * Runs an act, reading anything it threw as a removal that did not happen.
 *
 * `answered` does this for one call and this does it for the run of them,
 * because naming the bed can throw where writing to it merely refuses:
 * `mintedForSpace` reports a read the account would not answer by throwing, and
 * a rejection out of `performRemoval` would reject out through
 * `use-removal.ts`, which awaits it with nothing around it. That leaves the
 * confirmation drawn as working for ever with no way off it, which is the same
 * failure `handOverTheDeparture` above is guarded against.
 *
 * @param act - The act to run.
 * @returns What happened, where a throw means nothing was taken out.
 */
async function guarded(act: () => Promise<RemovalOutcome>): Promise<RemovalOutcome> {
  try {
    return await act();
  } catch (error: unknown) {
    return { kind: 'failed', reason: reasonOf(error) };
  }
}

/**
 * What the database calls the bed the thing being taken out stands in.
 *
 * @param steps - The calls.
 * @param garden - The garden and the cell its place sits in.
 * @param spaceId - The identifier the device knows the bed by.
 * @returns The identities, or null where nothing could name the bed.
 */
async function namedSpace(
  steps: RemovalSteps,
  garden: RemovalGarden,
  spaceId: string,
): Promise<MintedGarden | null> {
  const space = garden.spaces.find((one) => one.id === spaceId);
  if (space === undefined) return null;
  return await mintedForSpace(steps, space, garden.cellKey);
}

/**
 * What the account calls the one thing being taken out, or null.
 *
 * All three come out of the one document `create_garden` answered with, which
 * is where `publish-edit.ts` reads them from for every other answer about a
 * garden: the bed itself, the container under the key the device knows it by,
 * and the plant under its own. A bed is therefore always named once the entry
 * exists, and the other two can be missing from an entry written before that
 * half of it travelled; `identities.ts` says what such an entry means.
 *
 * @param minted - What the database calls the bed and everything in it.
 * @param removal - What is going.
 * @returns The row the account holds, or null.
 */
function accountIdentifierFor(minted: MintedGarden, removal: OneThing): string | null {
  if (removal.kind === 'space') return minted.space;
  if (removal.kind === 'container') return minted.containers[removal.containerId] ?? null;
  return plantingIdentityFor(minted, removal.plantingId);
}

/**
 * The one write this removal makes, once the account's own name for the thing
 * is known.
 *
 * The call is built rather than made, so the branch that chooses it and the
 * guard that reads its answer stay apart: `answered` is what turns either way a
 * write can fail into an outcome, and it reads one call rather than three.
 *
 * @param steps - The calls.
 * @param removal - What is going.
 * @param id - What the account calls it.
 * @param on - The day it happened, as an instant.
 * @returns The call to make.
 */
function removalCall(
  steps: RemovalSteps,
  removal: OneThing,
  id: string,
  on: string,
): () => PromiseLike<RemovalCallAnswer> {
  if (removal.kind === 'space') return () => steps.archiveSpace(id);
  if (removal.kind === 'container') return () => steps.archiveContainer(id, on);
  return () => steps.removePlanting(id, on);
}

/**
 * Whether this act would leave the gardener with no garden space at all.
 *
 * Read through `isTheOnlySpace` rather than counted here, because the season's
 * own fold reads that same judgement and two counts of one garden is two places
 * for them to disagree about it; see `THE_LAST_BED_STAYS` for what the disagreement
 * cost. A container is not asked about, because `archive_container` refuses the
 * last one in a bed by name and the row that would open it is already drawn
 * without a press.
 *
 * @param removal - What is going.
 * @param garden - The garden it stands in.
 * @returns True where the act is refused before anything is told.
 */
function theLastBedStays(removal: OneThing, garden: RemovalGarden): boolean {
  return removal.kind === 'space' && isTheOnlySpace(garden.spaces);
}

/**
 * Takes one thing out of a garden that stays, naming it to the account first.
 *
 * **Every write into an existing garden begins by asking what the database
 * calls it, and this road was the one that did not.** The phone keys its garden
 * on identifiers it minted itself, so a bed is `space-<epoch>`, the container
 * under it is `<space>-container` and a plant is `<space>-<slug>`; Postgres
 * mints uuids, and `0037_before_something_is_gone.sql` declares all three of
 * these parameters as one. So a device identifier sent straight never reached
 * the ownership check inside the function at all: it was refused at the cast,
 * as `22P02 invalid input syntax for type uuid`, and the gardener met the
 * failure card over a bed that stayed exactly where it was.
 *
 * **A garden read back off the account is what hid it.** `gardenSpaceFrom` in
 * `@trellis/db/garden` maps each row's own identifier onto the space it builds,
 * so every bed on a handset that restored a garden after a reinstall is already
 * named by the uuid the account holds and every deletion there worked. A garden
 * set up on the handset in front of you is the one that did not.
 *
 * So it asks `mintedForSpace` first, which is the same one question
 * `publish-edit.ts`, `publish-planting.ts` and `publish-container.ts` each ask
 * before their own writes, and whose own docblock states the rule this road
 * broke.
 *
 * **The one refusal it makes comes before even that**, because a bed this is
 * going to refuse is a bed there is no point naming; see `theLastBedStays`.
 *
 * @param steps - The calls.
 * @param removal - What is going.
 * @param garden - The garden and the cell its place sits in.
 * @param on - The day it happened, as an instant.
 * @returns What happened.
 */
async function takeOneThingOut(
  steps: RemovalSteps,
  removal: OneThing,
  garden: RemovalGarden,
  on: string,
): Promise<RemovalOutcome> {
  if (theLastBedStays(removal, garden)) {
    return { kind: 'failed', reason: THE_LAST_BED_STAYS };
  }
  const minted = await namedSpace(steps, garden, removal.spaceId);
  if (minted === null) return { kind: 'failed', reason: THE_BED_IS_NOT_NAMED };
  const id = accountIdentifierFor(minted, removal);
  if (id === null) return { kind: 'failed', reason: THE_THING_IN_THE_BED_IS_NOT_NAMED };
  return await answered(removalCall(steps, removal, id, on));
}

/**
 * Tells the account what the gardener has just taken out.
 *
 * The account is the one caller that names no bed and asks nothing: the row it
 * deletes is the caller's own profile, read off the session, and the function
 * checks the identifier against that session anyway. That is why it was the one
 * deletion in the product that worked, and why the three below it are one fix
 * rather than three; see `takeOneThingOut`.
 *
 * @param steps - The calls.
 * @param removal - What is going.
 * @param garden - The garden and the cell its place sits in.
 * @param on - The day it happened, as an instant.
 * @returns What happened.
 */
export async function performRemoval(
  steps: RemovalSteps,
  removal: Removal,
  garden: RemovalGarden,
  on: string,
): Promise<RemovalOutcome> {
  if (removal.kind === 'account') return await deleteAccount(steps);
  return await guarded(() => takeOneThingOut(steps, removal, garden, on));
}
