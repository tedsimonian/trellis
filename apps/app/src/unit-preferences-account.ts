import type { UnitPreferences } from '@trellis/domain';

import { supabase } from './supabase';
import { accountUnitPreferencesFrom, UNIT_COLUMNS } from './unit-preferences';

/**
 * The two calls the unit settings make, against the real database.
 *
 * The same arrangement `you/reach-account.ts` is in: the rules are in the pure
 * module beside this one and this is the wiring, so the store above it never
 * has to import the Supabase client and a test never has to stand one up.
 *
 * Both raise rather than answering with a failure shape, because the store's
 * effects already take a rejection as the failure.
 */

/**
 * What the account says this gardener reads their numbers in.
 *
 * No filter and no identifier. `profiles_own_read` in `0006_grants_and_rls.sql`
 * is `id = current_profile_id()`, so a select over the whole table returns the
 * caller's own row and nothing else. Passing an id would be the app restating a
 * rule the database already enforces.
 *
 * @returns The stored choice, or null where nobody has answered yet.
 * @throws {Error} When the row could not be read.
 */
export async function readUnitPreferences(): Promise<UnitPreferences | null> {
  const { data, error } = await supabase.from('profiles').select(UNIT_COLUMNS).maybeSingle();
  if (error !== null) throw new Error(error.message);
  return accountUnitPreferencesFrom(data);
}

/**
 * Stores a change to them.
 *
 * `set_unit_preferences` is a `SECURITY DEFINER` function that takes the
 * profile from the session, because the signed-in role holds no write privilege
 * on `profiles` at all. Both columns go in one call, so an account that had said
 * nothing cannot end up half answered.
 *
 * @param preferences - What the account should say.
 * @throws {Error} When the write did not land.
 */
export async function writeUnitPreferences(preferences: UnitPreferences): Promise<void> {
  const { error } = await supabase.rpc('set_unit_preferences', {
    p_length: preferences.length,
    p_temperature: preferences.temperature,
  });
  if (error !== null) throw new Error(error.message);
}
