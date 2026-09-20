import type { TimeInvestment } from '@trellis/domain';

import { supabase } from '../backend/supabase';
import { TIME_INVESTMENT_COLUMNS, timeInvestmentFrom } from './time-investment';

// Row level security limits an unfiltered select on `profiles` to the caller's own row.
export async function readTimeInvestment(): Promise<TimeInvestment> {
  const { data, error } = await supabase
    .from('profiles')
    .select(TIME_INVESTMENT_COLUMNS)
    .maybeSingle();
  if (error !== null) throw new Error(error.message);
  return timeInvestmentFrom(data);
}

// The signed-in role holds no write privilege on `profiles`, so the write goes through this `SECURITY DEFINER` function, which takes the profile from the session.
export async function writeTimeInvestment(investment: TimeInvestment): Promise<void> {
  const { error } = await supabase.rpc('set_time_investment', {
    p_amount: investment.amount,
    p_unit: investment.unit,
    p_period: investment.period,
  });
  if (error !== null) throw new Error(error.message);
}
