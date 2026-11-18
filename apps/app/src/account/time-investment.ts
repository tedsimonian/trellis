import {
  positiveIntSchema,
  TIME_INVESTMENT_UNTIL_ASKED,
  timePeriodSchema,
  timeUnitSchema,
} from '@trellis/domain';
import type { TimeInvestment } from '@trellis/domain';
import { z } from 'zod';

export const ACCOUNT_DEFAULT_TIME_INVESTMENT: TimeInvestment = TIME_INVESTMENT_UNTIL_ASKED;

const timeInvestmentRowSchema = z.object({
  time_investment_amount: positiveIntSchema,
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});

export const TIME_INVESTMENT_COLUMNS =
  'time_investment_amount, time_investment_unit, time_investment_period';

export function timeInvestmentFrom(row: unknown): TimeInvestment {
  const parsed = timeInvestmentRowSchema.safeParse(row);
  if (!parsed.success) return ACCOUNT_DEFAULT_TIME_INVESTMENT;
  return {
    amount: parsed.data.time_investment_amount,
    unit: parsed.data.time_investment_unit,
    period: parsed.data.time_investment_period,
  };
}
