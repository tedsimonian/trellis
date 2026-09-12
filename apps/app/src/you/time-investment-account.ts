import type { TimeInvestment } from '@trellis/domain';

import { supabase } from '../supabase';
import { TIME_INVESTMENT_COLUMNS, timeInvestmentFrom } from './time-investment';

/**
 * The two calls the time investment makes, against the real database.
 *
 * The same arrangement `reach-account.ts` is in: the rules are in the pure
 * module beside this one and this is the wiring, so the store above it never
 * has to import the Supabase client and a test never has to stand one up.
 *
 * Both raise rather than answering with a failure shape, because the store's
 * two effects already take a rejection as the failure.
 */

/**
 * What the account says this gardener can give the garden.
 *
 * No filter and no identifier. `profiles_own_read` in `0006_grants_and_rls.sql`
 * is `id = current_profile_id()`, so a select over the whole table returns the
 * caller's own row and nothing else.
 *
 * @returns The stored week.
 * @throws {Error} When the row could not be read.
 */
export async function readTimeInvestment(): Promise<TimeInvestment> {
  const { data, error } = await supabase
    .from('profiles')
    .select(TIME_INVESTMENT_COLUMNS)
    .maybeSingle();
  if (error !== null) throw new Error(error.message);
  return timeInvestmentFrom(data);
}

/**
 * Stores a change to it.
 *
 * `set_time_investment` is a `SECURITY DEFINER` function that takes the profile
 * from the session, because the signed-in role holds no write privilege on
 * `profiles` at all. It takes all three parts in one call, which is what lets
 * this row go through `account-writes.ts` at all: that boundary drops a refused
 * offer, and dropping one is only safe where a later value carries the whole of
 * the setting's answer.
 *
 * @param investment - The week the account should hold.
 * @throws {Error} When the write did not land.
 */
export async function writeTimeInvestment(investment: TimeInvestment): Promise<void> {
  const { error } = await supabase.rpc('set_time_investment', {
    p_amount: investment.amount,
    p_unit: investment.unit,
    p_period: investment.period,
  });
  if (error !== null) throw new Error(error.message);
}
