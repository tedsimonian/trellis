import type { TemperatureUnit, UnitPreferences } from '@trellis/domain';

import { supabase } from './supabase';
import {
  accountUnitPreferencesFrom,
  askingWasAnswered,
  schemaHasNoUnitWritePath,
  unitWriteOutcomeFrom,
  UNIT_COLUMNS,
  type UnitWriteOutcome,
} from './unit-preferences';

/**
 * The three calls the unit settings make, against the real database.
 *
 * The same arrangement `you/reach-account.ts` is in: the rules are in the pure
 * module beside this one and this is the wiring, so the store above it never
 * has to import the Supabase client and a test never has to stand one up.
 *
 * The two reads raise rather than answering with a failure shape, because a
 * question that could not be put has one answer and the store's own effect
 * already takes a rejection as that answer. The write does not, because its two
 * failures are not one thing: see `writeUnitPreferences`.
 */

/**
 * The temperature the asking call fills its second half in with.
 *
 * Never stored: `set_unit_preferences` refuses the null half before it reaches
 * its UPDATE, which `probeUnitPreferences` in `packages/db/src/probes.ts` holds
 * against the real migrations. Any value of the vocabulary would do.
 */
const ASKING_TEMPERATURE: TemperatureUnit = 'celsius';

/**
 * What a question the server never answered is reported as, where the client
 * left no message of its own to carry.
 */
const COULD_NOT_ASK = 'The account could not be asked whether it holds the units.';

/**
 * Whether the account has anywhere to put the two units.
 *
 * **This is the one condition the whole store turns on.** Migration 0035 is
 * what creates `set_unit_preferences`, and it is applied to one of the two
 * hosted projects and not to the other. Measured with `pnpm db:drift` on
 * 29 August 2026: development holds it and is level at all 45 migrations, and
 * production has never run it and is 25 behind. A project without it has no
 * write path at all and its two columns still carry `0002`'s `metric` and
 * `0009`'s `celsius` as NOT NULL defaults, so where this says no the device copy
 * is authoritative and nothing is read from or written to the account. A project
 * that takes 0035 answers yes and every branch below it goes cold on its own,
 * with no value guard to delete and no flag to unset.
 *
 * **This call is the one thing that does not go cold, and it has to be
 * retired.** It runs on every mount, and against development the function
 * refuses the null half every time, so each launch already costs a round trip
 * ahead of the read and writes one `P0001` into that project's logs. It stays
 * while production is behind, because it is the only thing standing between an
 * imperial gardener on a production build and the metric defaults `0002` and
 * `0009` left in that project's row. What is owed before it can go is
 * `pnpm db:migrate --environment production`, which is the captain's own act.
 * Retiring it is `trellis-units-probe-outlives-its-purpose`.
 *
 * Asked by calling the write path with a null half. The function raises on that
 * before it reaches its UPDATE, so the call cannot store anything, and the two
 * answers are told apart deterministically: a schema that carries it refuses,
 * and a schema that does not answers `PGRST202`.
 *
 * **Only the function's own answer may answer this at all**, which is why the
 * reply is asked whether the function answered before it is asked what it said.
 * `askingWasAnswered` is a positive test for exactly that: a call that went
 * through, or a 4xx refusal carrying a code. Everything else replied in front of
 * the function and can say nothing about the schema, however real the code it
 * carries. On an un-migrated project reading one of those as an answer is the
 * whole defect back again: the row is then read, and its two column defaults are
 * drawn over a gardener who has been reading imperial since their first screen.
 *
 * So a question that could not be put raises, along with a refused connection, a
 * timeout, an expired session, and a pool or a schema cache answering 5xx in
 * front of the function. All of them are statements about the network, the
 * session or PostgREST's own connection layer rather than about the schema, and
 * the store treats them as an account it could not reach, which draws the device
 * copy and writes nothing.
 *
 * @returns True where the account carries the write path.
 * @throws {Error} When the question could not be put at all.
 */
export async function accountCarriesUnits(): Promise<boolean> {
  const reply = await supabase.rpc('set_unit_preferences', {
    p_length: null,
    p_temperature: ASKING_TEMPERATURE,
  });
  if (!askingWasAnswered(reply)) throw new Error(reply.error?.message ?? COULD_NOT_ASK);
  return !schemaHasNoUnitWritePath(reply.error);
}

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
 * **It answers rather than raising, which is where it parts from the two calls
 * above.** They ask a question, and a question that could not be put has one
 * answer. This is a press on its way to the account, and what the store owes the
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
