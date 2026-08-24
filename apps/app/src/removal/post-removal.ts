import { signOut } from '../google-auth';
import { supabase } from '../supabase';

import type { RemovalSteps } from './write';

/**
 * The four calls a removal makes, against the real database.
 *
 * All four are `SECURITY DEFINER` functions that take the profile from the
 * session, because the signed-in role holds no DELETE and no UPDATE privilege on
 * any of these tables. The phone names a row and the function decides, checking
 * in the same statement that the row is the caller's own; see
 * `0037_before_something_is_gone.sql`.
 *
 * `purge_profile` is the one that was already there. `0006_grants_and_rls.sql`
 * wrote it, revoked it from `PUBLIC` and never granted it to anybody, so
 * nothing could call it for eighteen days; 0037 adds the guard that makes it
 * safe to grant, which is that a gardener may purge their own profile and no
 * other.
 *
 * Wiring with no decision in it. What the answers mean is `write.ts`.
 */

/**
 * How long any of the four may take before it is abandoned.
 *
 * The same ten seconds every other write to this project is given, because all
 * of them are one round trip to the same hosted service over the same phone
 * connection. It matters more here than anywhere else: the gardener is looking
 * at a control that says it is working, so a request with no ceiling is a screen
 * they can never leave.
 */
const WRITE_TIMEOUT_MS = 10_000;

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
  if (profile === undefined) return { error: { message: 'There is no session to delete.' } };
  const { error } = await supabase
    .rpc('purge_profile', { p_profile: profile })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/** Every call a removal makes, against the real database and the real session. */
export const removalSteps: RemovalSteps = {
  purgeAccount: postAccountPurge,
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
};
