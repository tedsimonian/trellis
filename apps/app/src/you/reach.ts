import { NOTIFICATION_POLICY } from '@trellis/domain';

/**
 * How the product reaches the gardener, and the one place that becomes a drawn
 * row.
 *
 * The same seam `loadSeason` is for the day and `loadGarden` is for the garden.
 * `profiles.daily_digest_enabled` and `profiles.digest_hour_local` landed in
 * migration `0012` and both are readable by the signed-in role, but nothing in
 * the app reads the database at run time yet, so the values here are the ones
 * the account is created with. When the slice that reads and writes a profile
 * lands, the row arrives from Supabase in this shape and only `loadReach`
 * changes.
 *
 * Neither figure is typed in. Both come from `NOTIFICATION_POLICY`, which is the
 * constant `0012` wrote its own defaults against: the migration states that the
 * hour defaults to 7 "because that is the hour the You screen states, and it is
 * the hour NOTIFICATION_POLICY.quietHoursEndLocal already ends quiet hours on,
 * so the digest lands on the first minute of the day it is allowed to speak". A
 * second copy of either number here is the drift that comment exists to prevent.
 *
 * There is deliberately no digest-off state. The column can hold false, and the
 * design system draws no row for it: `component-surfaces.html` states the row one
 * way and `scenario-notifications.html` writes no copy for a gardener who has
 * turned the daily message off. Nothing in the app can set it either, because
 * the row has no destination yet. The slice that gives the row somewhere to lead
 * is the slice that has to take that second sentence back to the design system.
 */

/** What the account says about reaching the gardener. */
export interface Reach {
  /**
   * How many messages a day that is.
   *
   * One, and the whole anti-fatigue design rests on it: sixty-four percent of
   * users abandon an app that sends more than five pushes a week, so the budget
   * is one digest a day plus a frost interrupt class and nothing else.
   */
  readonly messagesPerDay: number;
  /**
   * The hour of the gardener's own day the digest is delivered on.
   *
   * Local rather than UTC. Seven o'clock is a promise about somebody's morning,
   * and it has to stay their morning when daylight saving moves and when they
   * fly somewhere else.
   */
  readonly digestHourLocal: number;
}

/**
 * What the account says today.
 *
 * @returns The daily message count and the hour it lands on.
 */
export function loadReach(): Reach {
  return {
    messagesPerDay: NOTIFICATION_POLICY.maxDigestsPerDay,
    digestHourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
  };
}
