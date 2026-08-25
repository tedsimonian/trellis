import { identityAnswerSchema, IDENTITY_METHOD, IDENTITY_ROUTE } from '@trellis/domain';

import { forgetGardener } from '../device-store';
import { env } from '../env';
import { signOut } from '../google-auth';
import { supabase } from '../supabase';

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
 * Wiring with no decision in it. What the answers mean is `write.ts`.
 */

/**
 * How long any one of these calls may take before it is abandoned.
 *
 * The same ten seconds every other write to this project is given, because each
 * of them is one round trip to a hosted service over the same phone connection.
 * It matters more here than anywhere else: the gardener is looking at a control
 * that says it is working, so a request with no ceiling is a screen they can
 * never leave.
 */
const WRITE_TIMEOUT_MS = 10_000;

/**
 * What is said where this build was made with no engine address.
 *
 * `EXPO_PUBLIC_ENGINE_URL` is optional, because it cannot exist until the engine
 * is deployed and no other surface in the app reads it. The gardener is told
 * their sign-in is still here, which is true, and this names why in the log.
 */
const NO_ENGINE_ADDRESS = 'This build carries no engine address, so the sign-in cannot be deleted.';

/** What is said where there is no session to delete anything with. */
const NO_SESSION = 'There is no session to delete.';

/** Trailing slashes on the engine address, so joining the route cannot double one. */
const TRAILING_SLASHES = /\/+$/;

/**
 * Reads a body that should be JSON, without throwing on one that is not.
 *
 * A deployment answering an HTML gateway page is a real answer about the
 * identity, so it has to become a sentence rather than an exception.
 *
 * @param body - Whatever came back.
 * @returns The parsed body, or null where it was not JSON at all.
 */
function parsed(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/**
 * Turns the engine's answer into the shape every other call here resolves to.
 *
 * @param status - The status it answered with.
 * @param body - What it said.
 * @returns Nothing where the identity has gone, and the reason where it has not.
 */
function answerIn(status: number, body: string): RemovalCallAnswer {
  const answer = identityAnswerSchema.safeParse(parsed(body));
  if (!answer.success) return { error: { message: `The engine answered ${status}.` } };
  return answer.data.deleted ? { error: null } : { error: { message: answer.data.reason } };
}

/**
 * Takes the gardener's sign-in identity away, through the engine.
 *
 * The session travels as the bearer and nothing else does: the engine reads who
 * is asking off that token, so there is no identifier to send and a gardener can
 * only ever delete their own identity.
 *
 * @returns Whatever the engine said about it.
 */
const postIdentityDeletion = async (): Promise<RemovalCallAnswer> => {
  const engine = env.EXPO_PUBLIC_ENGINE_URL;
  if (engine === undefined) return { error: { message: NO_ENGINE_ADDRESS } };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token === undefined) return { error: { message: NO_SESSION } };
  const response = await fetch(`${engine.replace(TRAILING_SLASHES, '')}${IDENTITY_ROUTE}`, {
    method: IDENTITY_METHOD,
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });
  return answerIn(response.status, await response.text());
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
  purgeAccount: postAccountPurge,
  deleteIdentity: postIdentityDeletion,
  archiveSpace: async (spaceId: string) => {
    const { error } = await supabase
      .rpc('archive_garden_space', { p_space: spaceId })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  archiveContainer: async (containerId: string, on: string) => {
    const { error } = await supabase
      .rpc('archive_container', { p_container: containerId, p_on: on })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  removePlanting: async (plantingId: string, on: string) => {
    const { error } = await supabase
      .rpc('remove_planting', { p_planting: plantingId, p_on: on })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  endSession: signOut,
  forgetGardener,
};
