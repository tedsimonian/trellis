import type { UnitPreferences } from '@trellis/domain';

import { supabase } from './supabase';
import {
  accountUnitPreferencesFrom,
  unitWriteOutcomeFrom,
  UNIT_COLUMNS,
  type UnitWriteOutcome,
} from './unit-preferences';

/**
 * The two calls the unit settings make, against the real database.
 *
 * The same arrangement `you/reach-account.ts` is in: the rules are in the pure
 * module beside this one and this is the wiring, so the store above it never
 * has to import the Supabase client and a test never has to stand one up.
 *
 * The read raises rather than answering with a failure shape, because a question
 * that could not be put has one answer and the store's own effect already takes
 * a rejection as that answer. The write does not, because its two failures are
 * not one thing: see `writeUnitPreferences`.
 *
 * There were three until 29 August 2026. `accountCarriesUnits` asked, on every
 * mount, whether the schema carried `set_unit_preferences` at all, and it is
 * retired: `pnpm db:drift` reported every project the app could then reach
 * level at 45 migrations, so 0035 was applied everywhere and the question has
 * one answer. There is one database now, which leaves it one answer.
 * `use-unit-preferences.ts` holds the whole of that reasoning.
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
 * **It answers rather than raising, which is where it parts from the read
 * above.** That one asks a question, and a question that could not be put has
 * one answer. This is a press on its way to the account, and what the store owes the
 * gardener turns on whether the account judged it or never heard it: a refusal
 * is worth saying out loud once, and a request that stopped in front of the
 * function is the ordinary state of a phone in a garden and is worth saying
 * nothing at all about. `unitWriteOutcomeFrom` is that reading, and it is
 * `askingWasAnswered`'s own rule rather than a second one.
 *
 * @param preferences - What the account should say.
 * @returns Whether it was stored, refused, or never delivered.
 */
export async function writeUnitPreferences(
  preferences: UnitPreferences,
): Promise<UnitWriteOutcome> {
  const reply = await supabase.rpc('set_unit_preferences', {
    p_length: preferences.length,
    p_temperature: preferences.temperature,
  });
  return unitWriteOutcomeFrom(reply);
}
