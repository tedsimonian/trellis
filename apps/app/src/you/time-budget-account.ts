import type { WeeklyTimeBudget } from '@trellis/domain';

import { supabase } from '../supabase';
import { TIME_BUDGET_COLUMNS, timeBudgetFrom } from './time-budget';

/**
 * The two calls the weekly time budget makes, against the real database.
 *
 * The same arrangement `reach-account.ts` is in: the rules are in the pure
 * module beside this one and this is the wiring, so the store above it never
 * has to import the Supabase client and a test never has to stand one up.
 *
 * Both raise rather than answering with a failure shape, because the store's
 * two effects already take a rejection as the failure.
 */

/**
 * What the account says this gardener's week holds.
 *
 * No filter and no identifier. `profiles_own_read` in `0006_grants_and_rls.sql`
 * is `id = current_profile_id()`, so a select over the whole table returns the
 * caller's own row and nothing else.
 *
 * @returns The stored band.
 * @throws {Error} When the row could not be read.
 */
export async function readTimeBudget(): Promise<WeeklyTimeBudget> {
  const { data, error } = await supabase.from('profiles').select(TIME_BUDGET_COLUMNS).maybeSingle();
  if (error !== null) throw new Error(error.message);
  return timeBudgetFrom(data);
}

/**
 * Stores a change to it.
 *
 * `set_time_budget` is a `SECURITY DEFINER` function that takes the profile
 * from the session, because the signed-in role holds no write privilege on
 * `profiles` at all.
 *
 * @param budget - The band the account should hold.
 * @throws {Error} When the write did not land.
 */
export async function writeTimeBudget(budget: WeeklyTimeBudget): Promise<void> {
  const { error } = await supabase.rpc('set_time_budget', { p_budget: budget });
  if (error !== null) throw new Error(error.message);
}
