import { DIGEST_HOURS, NOTIFICATION_POLICY } from '@trellis/domain';
import { z } from 'zod';

/**
 * How the product reaches the gardener, which is one stored answer in one
 * place.
 *
 * `profiles.daily_digest_enabled` and `profiles.digest_hour_local` landed in
 * migration `0012` and `set_digest_preference` in `0016` is the write path.
 * They are on the account and not on the device, and they have to be: the
 * server is what sends, so a preference the phone kept to itself would be a
 * switch that turned nothing off. This is the one place the app reads or writes
 * either, and `use-reach.ts` is the store around it.
 *
 * Neither default is typed in. Both come from `NOTIFICATION_POLICY`, which is
 * the constant `0012` wrote its own column defaults against: the migration says
 * the hour defaults to 7 "because that is the hour the You screen states, and
 * it is the hour NOTIFICATION_POLICY.quietHoursEndLocal already ends quiet
 * hours on, so the digest lands on the first minute of the day it is allowed to
 * speak". A second copy of either number here is the drift that comment exists
 * to prevent.
 *
 * The frost interrupt is deliberately not here. The design system runs three
 * channels and this gates the two digests, so a gardener who turns the daily
 * message off still gets a frost warning, which is what "frost warnings
 * whenever they come" promises and why this is a boolean about the digest
 * rather than one switch over everything.
 */

/** What the account says about reaching the gardener. */
export interface Reach {
  /** Whether the daily message is wanted at all. */
  readonly enabled: boolean;
  /**
   * The hour of the gardener's own day it is delivered on.
   *
   * Local rather than UTC. Seven o'clock is a promise about somebody's morning,
   * and it has to stay their morning when daylight saving moves and when they
   * fly somewhere else. The server does the arithmetic at send time, with the
   * zone in hand, which is the one place it can be done correctly.
   */
  readonly hourLocal: number;
}

/**
 * What the account is created with, and what the row states until the read
 * lands.
 *
 * The same two values the column defaults are, read from the same constant, so
 * the app cannot draw one answer while the database holds another.
 */
export const ACCOUNT_DEFAULT_REACH: Reach = {
  enabled: true,
  hourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
};

/** How many messages a day the product sends at most, which the row states in words. */
export const MESSAGES_PER_DAY = NOTIFICATION_POLICY.maxDigestsPerDay;

/** The two columns, as the row arrives from PostgREST. */
const reachRowSchema = z.object({
  daily_digest_enabled: z.boolean(),
  digest_hour_local: z.number().int().min(0).max(23),
});

/** The columns this reads, named once so the read and the schema cannot drift. */
export const REACH_COLUMNS = 'daily_digest_enabled,digest_hour_local';

/**
 * The stored answer, read out of whatever the profile row arrived as.
 *
 * A row that is not the shape this version speaks leaves the account default
 * standing rather than raising. The row is one gardener's own and the only way
 * it can be malformed is a schema this build does not know about, and the
 * default is the honest thing to draw in that case: it is what a fresh account
 * holds.
 *
 * @param row - Whatever the read returned.
 * @returns The stored answer, or the account default.
 */
export function reachFrom(row: unknown): Reach {
  const parsed = reachRowSchema.safeParse(row);
  if (!parsed.success) return ACCOUNT_DEFAULT_REACH;
  return { enabled: parsed.data.daily_digest_enabled, hourLocal: parsed.data.digest_hour_local };
}

/**
 * The hours the gardener may choose between.
 *
 * Every hour outside quiet hours, from `@trellis/domain`, which is the one
 * definition the sweep also reads. A screen that offered an hour the server
 * would then refuse to speak on would be a control that does not behave.
 */
export const CHOOSABLE_HOURS = DIGEST_HOURS;
