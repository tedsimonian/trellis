import { TIME_INVESTMENT_UNTIL_ASKED, timePeriodSchema, timeUnitSchema } from '@trellis/domain';
import type { TimeInvestment } from '@trellis/domain';
import { z } from 'zod';

/**
 * How much time the gardener says they can give the garden, which is one stored
 * answer in one place.
 *
 * Three columns rather than one band, since `0051`: an amount, the unit it is
 * stated in and the period it comes round on. It is the only input in the
 * product that changes how many jobs are released: `minutesAWeekOf` in
 * `@trellis/domain` is where the three become one figure, `weeklyReleaseCap`
 * is where that figure becomes a number of jobs, and `rejectForVolume` in the
 * task engine is the only gate that reads it. So it is on the account rather
 * than on the device, because the engine plans against the account and an
 * answer the phone kept to itself would be one nothing acted on.
 *
 * It was asked once, at setting up, and could not be changed afterwards:
 * `create_garden` and `add_space` were the only writers and neither is
 * reachable from a settings row. `set_time_investment` is the write path, and
 * this is the one place the app reads or writes the three columns at run time.
 *
 * **The season carries a week of its own and it is not this one.**
 * `Season.timeInvestment` records what the plan was built with, which is what a
 * rebuild has to spend rather than guess, and it is null where nobody was
 * asked. The row on the You tab states what the account holds now, which is
 * what the next plan will be built with, so it reads the account and never the
 * season.
 */

/**
 * What the account holds until it is told otherwise, and what the view states
 * until the read lands.
 *
 * The domain's own figure rather than one typed again here, and `0051` gave
 * the three columns exactly that answer as their defaults, so a row nobody has
 * written and a read this module could not parse state the same week.
 */
export const ACCOUNT_DEFAULT_TIME_INVESTMENT: TimeInvestment = TIME_INVESTMENT_UNTIL_ASKED;

/**
 * The three columns, as the row arrives from PostgREST.
 *
 * The amount is a whole number above nought, which is `time_investment_is_some_time`
 * in `0051` said in the shape a reader can check: a row failing it is a row
 * this build cannot read rather than one to draw.
 */
const timeInvestmentRowSchema = z.object({
  time_investment_amount: z.number().int().positive(),
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});

/** The columns this reads, named once so the read and the schema cannot drift. */
export const TIME_INVESTMENT_COLUMNS =
  'time_investment_amount, time_investment_unit, time_investment_period';

/**
 * The stored week, read out of whatever the profile row arrived as.
 *
 * A row that is not the shape this version speaks leaves the account default
 * standing rather than raising, which is the reading `reachFrom` beside it
 * takes of the same failure: the row is one gardener's own and the only way it
 * can be malformed is a schema this build does not know about, and the default
 * is what a fresh account holds.
 *
 * @param row - Whatever the read returned.
 * @returns The stored week, or the account default.
 */
export function timeInvestmentFrom(row: unknown): TimeInvestment {
  const parsed = timeInvestmentRowSchema.safeParse(row);
  if (!parsed.success) return ACCOUNT_DEFAULT_TIME_INVESTMENT;
  return {
    amount: parsed.data.time_investment_amount,
    unit: parsed.data.time_investment_unit,
    period: parsed.data.time_investment_period,
  };
}
