import { env } from '../env';
import { readAccountNames, readIdentities, rememberSpace } from '../garden/identity-store';
import { readOwnSpaces } from '../garden/post-planting';
import { signOutWithinTheBudget } from '../google-auth';
import { recordLandingNote } from '../sign-in/landing-note';
import { supabase } from '../supabase';

import { WRITE_TIMEOUT_MS } from './budget';
import { askToDeleteTheIdentity, NO_SESSION, type SendCall } from './identity-call';
import type { RemovalCallAnswer, RemovalSteps } from './write';

/**
 * Every call a removal makes, against the real database, the real engine and the
 * real session.
 *
 * The four writes into the database are `SECURITY DEFINER` functions that take
 * the profile from the session, because the signed-in role holds no DELETE and
 * no UPDATE privilege on any of these tables. The phone names a row and the
 * function decides, checking in the same statement that the row is the caller's
 * own; see `0037_before_something_is_gone.sql`.
 *
 * `purge_profile` is the one that was already there. `0006_grants_and_rls.sql`
 * wrote it, revoked it from `PUBLIC` and never granted it to anybody, so
 * nothing could call it for eighteen days; 0037 adds the guard that makes it
 * safe to grant, which is that a gardener may purge their own profile and no
 * other.
 *
 * The fifth is not a database call at all. Deleting an account has to take the
 * sign-in identity with it, that needs Supabase's admin API and the secret key,
 * and `apps/app/src/env-contract.ts` keeps that key out of this bundle, so the
 * phone asks the engine and the engine holds the credential. See
 * `packages/domain/src/identity.ts`.
 *
 * The sixth is not a call to anything at all. A deletion that could not take the
 * sign-in identity away has a sentence to say and no screen of its own left to
 * say it on, so it leaves one for the sign-in screen; `sign-in/landing-note.ts`
 * carries it there and owns which sentence wins where an act leaves more than
 * one. When it is left is `write.ts`, and it is the ordering that matters.
 *
 * The seventh is the whole departure, which is the session, this handset and the
 * sentence about it, and it is the one call here that is bounded by waiting
 * rather than by a signal: `performSignOut` reaches two native calls and neither
 * of them takes one, so the same budget is spent on how long the act stands
 * still for it. It is taken already bounded, as `signOutWithinTheBudget` from
 * `../google-auth`, which is the one place that ceiling is put on and is where
 * the Account screen's own sign-out takes it from too. `budget.ts` holds the
 * figure and the whole of that reasoning.
 *
 * There is no eighth. This file wired a `forgetGardener` of its own until
 * 5 September 2026, so the gardener's device keys were cleared twice under two
 * rules that disagreed about a session still held; `write.ts` says what that
 * cost and `../sign-out.ts` states the one rule that replaced them.
 *
 * **The four beside them are what name the bed**, and they are the same four
 * `garden/use-edits.ts` already hands `publishEdits`: the device's own ledger,
 * what the account still knows a renamed thing by, the read that recognises a
 * bed the ledger cannot name, and the write that records what that read learned.
 * Three of the four removals name a row in an existing garden, and until
 * 6 September 2026 this file sent the identifier the *phone* minted straight
 * into functions declared to take the account's; `write.ts` says what that cost.
 *
 * Wiring with no decision in it. What the identity call's three answers mean is
 * `identity-call.ts`, and what the act does with them is `write.ts`.
 */

/**
 * Sends the one request this app makes to the engine.
 *
 * The ceiling is spent here rather than inside the call, so every request this
 * file makes is abandoned after the same ten seconds whichever service it goes
 * to.
 *
 * @param request - Where to send it and what to send.
 * @returns Whatever came back.
 */
const sendToTheEngine: SendCall = async (request) =>
  fetch(request.url, {
    method: request.method,
    headers: request.headers,
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });

/**
 * Takes the gardener's sign-in identity away, through the engine.
 *
 * @returns Whatever the engine said about it.
 */
const postIdentityDeletion = async (): Promise<RemovalCallAnswer> => {
  const { data } = await supabase.auth.getSession();
  return askToDeleteTheIdentity(
    sendToTheEngine,
    env.EXPO_PUBLIC_ENGINE_URL,
    data.session?.access_token,
  );
};

/**
 * Deletes the gardener's own account and everything under it.
 *
 * It takes the profile as an argument because that is the signature `0006`
 * wrote, and the function refuses any identifier but the caller's own rather
 * than trusting it. The session is what says who is asking, so the identifier
 * is read off the session here rather than carried down from a screen: a
 * removal names a row in every other case, and the one row this could name is
 * the one the database is going to check against the session anyway.
 *
 * @returns Whatever Supabase said about it.
 */
const postAccountPurge = async (): Promise<{
  readonly error: { readonly message: string } | null;
}> => {
  const { data } = await supabase.auth.getSession();
  const profile = data.session?.user.id;
  if (profile === undefined) return { error: { message: NO_SESSION } };
  const { error } = await supabase
    .rpc('purge_profile', { p_profile: profile })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/** Every call a removal makes, against the real database and the real session. */
export const removalSteps: RemovalSteps = {
  readIdentities,
  readAccountNames,
  readSpaces: readOwnSpaces,
  remember: rememberSpace,
  purgeAccount: postAccountPurge,
  deleteIdentity: postIdentityDeletion,
  archiveSpace: async (space: string) => {
    const { error } = await supabase
      .rpc('archive_garden_space', { p_space: space })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  archiveContainer: async (container: string, on: string) => {
    const { error } = await supabase
      .rpc('archive_container', { p_container: container, p_on: on })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  removePlanting: async (planting: string, on: string) => {
    const { error } = await supabase
      .rpc('remove_planting', { p_planting: planting, p_on: on })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  leaveNote: recordLandingNote,
  endSession: signOutWithinTheBudget,
};
