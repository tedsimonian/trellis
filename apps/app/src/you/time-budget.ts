import { WEEKLY_TIME_BUDGET_VALUES, weeklyTimeBudgetSchema } from '@trellis/domain';
import type { WeeklyTimeBudget } from '@trellis/domain';
import { z } from 'zod';

/**
 * How much time the gardener says their week holds, which is one stored answer
 * in one place.
 *
 * `profiles.weekly_time_budget` landed in migration `0012` and it is the only
 * input in the product that changes how many jobs are released:
 * `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET` in `@trellis/domain` is the one place it
 * becomes a number, and `rejectForVolume` in the task engine is the only gate
 * that reads it. So it is on the account rather than on the device, because the
 * engine plans against the account and a band the phone kept to itself would be
 * an answer nothing acted on.
 *
 * It was asked once, at setting up, and could not be changed afterwards:
 * `create_garden` and `add_space` were the only writers and neither is
 * reachable from a settings row. `set_time_budget` is the write path, and this
 * is the one place the app reads or writes the column at run time.
 *
 * **The season carries a band of its own and it is not this one.**
 * `Season.timeBudget` records what the plan was built with, which is what a
 * rebuild has to spend rather than guess, and it is null where nobody was
 * asked. The row on the You tab states what the account holds now, which is
 * what the next plan will be built with, so it reads the account and never the
 * season.
 */

/**
 * What the account holds until it is told otherwise, and what the row states
 * until the read lands.
 *
 * The lowest band, read off the order the catalogue declares rather than typed
 * again here. `data/enums/weekly_time_budget.yaml` states that order and its
 * reason in one line, "ordered, low to high, because an unanswered question
 * falls to the lowest band", and `0012` gave the column the same value as its
 * default. A second copy of it here is the drift this avoids.
 */
export const ACCOUNT_DEFAULT_TIME_BUDGET: WeeklyTimeBudget = WEEKLY_TIME_BUDGET_VALUES[0];

/** The one column, as the row arrives from PostgREST. */
const timeBudgetRowSchema = z.object({ weekly_time_budget: weeklyTimeBudgetSchema });

/** The column this reads, named once so the read and the schema cannot drift. */
export const TIME_BUDGET_COLUMNS = 'weekly_time_budget';

/**
 * The stored band, read out of whatever the profile row arrived as.
 *
 * A row that is not the shape this version speaks leaves the account default
 * standing rather than raising, which is the reading `reachFrom` beside it
 * takes of the same failure: the row is one gardener's own and the only way it
 * can be malformed is a schema this build does not know about, and the default
 * is what a fresh account holds.
 *
 * @param row - Whatever the read returned.
 * @returns The stored band, or the account default.
 */
export function timeBudgetFrom(row: unknown): WeeklyTimeBudget {
  const parsed = timeBudgetRowSchema.safeParse(row);
  return parsed.success ? parsed.data.weekly_time_budget : ACCOUNT_DEFAULT_TIME_BUDGET;
}
