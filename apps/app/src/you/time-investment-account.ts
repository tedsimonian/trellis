import type { TimeInvestment } from '@trellis/domain';

import { supabase } from '../backend/supabase';
import { TIME_INVESTMENT_COLUMNS, timeInvestmentFrom } from './time-investment';

/**
 * Reads the signed-in gardener's time investment. The select names no profile, because row level security limits `profiles` to the caller's own row.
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
 * Saves the signed-in gardener's time investment through `set_time_investment`, a `SECURITY DEFINER` function that takes the profile from the session, because the signed-in role cannot write to `profiles`.
 */
export async function writeTimeInvestment(investment: TimeInvestment): Promise<void> {
  const { error } = await supabase.rpc('set_time_investment', {
    p_amount: investment.amount,
    p_unit: investment.unit,
    p_period: investment.period,
  });
  if (error !== null) throw new Error(error.message);
}
