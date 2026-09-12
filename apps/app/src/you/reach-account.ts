import { supabase } from '../supabase';
import { REACH_COLUMNS, reachFrom, type Reach } from './reach';

/**
 * The two calls the reach setting makes, against the real database.
 *
 * The same arrangement `record/post-status.ts` is in: the rules are in the pure
 * module beside this one and this is the wiring, so the store above it never
 * has to import the Supabase client and a test never has to stand one up.
 *
 * Both raise rather than answering with a failure shape, because the store's
 * two effects already take a rejection as the failure: see `use-reach.ts`, and
 * `record/provider.tsx`, which handles a device write the same way.
 */

/**
 * What the account says about reaching this gardener.
 *
 * No filter and no identifier. `profiles_own_read` in `0006_grants_and_rls.sql`
 * is `id = current_profile_id()` and `notification_preferences_owner_read` in
 * `0051` is the same predicate one table along, so a select over the whole table
 * returns the caller's own row and the answers under it and nothing else.
 * Passing an id would be the app restating a rule the database already enforces,
 * and getting it wrong would be a way to read somebody else's row if that rule
 * ever slipped.
 *
 * @returns The stored answer.
 * @throws {Error} When the row could not be read.
 */
export async function readReach(): Promise<Reach> {
  const { data, error } = await supabase.from('profiles').select(REACH_COLUMNS).maybeSingle();
  if (error !== null) throw new Error(error.message);
  return reachFrom(data);
}

/**
 * Stores a change to it.
 *
 * `set_notification_preferences` is a `SECURITY DEFINER` function that takes the
 * profile from the session, because the signed-in role holds no write privilege
 * on `profiles` or on `notification_preferences` at all. Every answer goes in
 * one call: the view is one setting, and writing a row at a time would leave a
 * gardener holding a view that states answers the account refused, which is the
 * failure `account-writes.ts` keeps one write in the air to prevent.
 *
 * The answers travel as a document keyed by kind, so a kind added to the
 * catalogue reaches the account without this call changing shape.
 *
 * @param reach - What the account should say.
 * @throws {Error} When the write did not land.
 */
export async function writeReach(reach: Reach): Promise<void> {
  const { error } = await supabase.rpc('set_notification_preferences', {
    p_answers: reach.answers,
    p_hour: reach.hourLocal,
  });
  if (error !== null) throw new Error(error.message);
}
