import {
  DIGEST_HOURS,
  NOTIFICATION_POLICY,
  notificationIsWanted,
  notificationKindSchema,
  type NotificationKind,
} from '@trellis/domain';
import { z } from 'zod';

/**
 * How the product reaches the gardener, which is one stored answer in one
 * place.
 *
 * Two halves, both on the account and neither on the device. The server is what
 * sends, so an answer the phone kept to itself would be a switch that turned
 * nothing off.
 *
 * The first half is an answer per kind of message, in `notification_preferences`
 * from migration `0051`. It replaced `profiles.daily_digest_enabled`, which
 * gated the two digest channels and left the frost interrupt gated by nothing:
 * `0016` wrote that down as deliberate and the captain's playtest of 11
 * September 2026 settled that it is not. Every kind is the gardener's to answer
 * now, and the list of them is `NOTIFICATION_KINDS` in `@trellis/domain` rather
 * than a set of rows laid out by hand, so a kind added to the catalogue is a
 * row on the view without a screen being touched.
 *
 * The second half is the hour the daily message arrives on, which is still
 * `profiles.digest_hour_local` and is untouched by any of it.
 *
 * `set_notification_preferences` is the one write path, `reach-account.ts` is
 * the wiring and `use-reach.ts` is the store. Neither default is typed in: both
 * come from the constants the migrations wrote their own defaults against, and
 * a second copy of either here is the drift those comments exist to prevent.
 */

/**
 * What the gardener has said, keyed by kind.
 *
 * Partial, because a kind nobody has answered has no row and a gardener has
 * answered none of them until they open the view. `notificationIsWanted` is the
 * one reading of that silence, and it is the domain's rather than this file's,
 * because the server reads the same silence and the two may not disagree.
 */
export type NotificationAnswers = Readonly<Partial<Record<NotificationKind, boolean>>>;

/** What the account says about reaching the gardener. */
export interface Reach {
  /**
   * The hour of the gardener's own day the daily message is delivered on.
   *
   * Local rather than UTC. Seven o'clock is a promise about somebody's morning,
   * and it has to stay their morning when daylight saving moves and when they
   * fly somewhere else. The server does the arithmetic at send time, with the
   * zone in hand, which is the one place it can be done correctly.
   */
  readonly hourLocal: number;
  /** Which kinds of message are wanted, where anything unsaid is the default. */
  readonly answers: NotificationAnswers;
}

/**
 * What the account is created with, and what the view states until the read
 * lands.
 *
 * The hour is the column default read from the same constant, so the app cannot
 * draw one answer while the database holds another. Nothing is said about any
 * kind, because a fresh account really has said nothing: every row states its
 * kind's own declared default until the gardener answers it.
 */
export const ACCOUNT_DEFAULT_REACH: Reach = {
  hourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
  answers: {},
};

/** How many messages a day the product sends at most, which the view states in words. */
export const MESSAGES_PER_DAY = NOTIFICATION_POLICY.maxDigestsPerDay;

/**
 * One stored answer, as the embedded row arrives from PostgREST.
 *
 * A kind this build does not know about is a row a later build wrote, so it is
 * dropped rather than refused: the answers this build can draw are still the
 * gardener's own, and refusing the whole read would put the view back to
 * defaults over an account that holds real answers.
 */
const answerRowSchema = z.object({ kind: notificationKindSchema, enabled: z.boolean() });

/** The profile row, with the gardener's own answers embedded under it. */
const reachRowSchema = z.object({
  digest_hour_local: z.number().int().min(0).max(23),
  notification_preferences: z.array(z.unknown()),
});

/** What this reads, named once so the read and the schema cannot drift. */
export const REACH_COLUMNS = 'digest_hour_local,notification_preferences(kind,enabled)';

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

  const answers: Partial<Record<NotificationKind, boolean>> = {};
  for (const stored of parsed.data.notification_preferences) {
    const answer = answerRowSchema.safeParse(stored);
    if (answer.success) answers[answer.data.kind] = answer.data.enabled;
  }
  return { hourLocal: parsed.data.digest_hour_local, answers };
}

/**
 * Whether one kind of message is wanted, given what the account holds.
 *
 * @param reach - The stored answer.
 * @param kind - The kind being asked about.
 * @returns True where the product may send it.
 */
export function wants(reach: Reach, kind: NotificationKind): boolean {
  return notificationIsWanted(kind, reach.answers);
}

/**
 * The same answer with one kind turned over.
 *
 * A new object rather than a mutation, because the store folds it into whatever
 * React holds and two presses in one tick have to keep both.
 *
 * @param reach - The answer as it stands.
 * @param kind - Which kind was pressed.
 * @param enabled - What the gardener said about it.
 * @returns The whole answer, with that one kind changed.
 */
export function withNotification(reach: Reach, kind: NotificationKind, enabled: boolean): Reach {
  return { ...reach, answers: { ...reach.answers, [kind]: enabled } };
}

/**
 * The hours the gardener may choose between.
 *
 * Every hour outside quiet hours, from `@trellis/domain`, which is the one
 * definition the sweep also reads. A view that offered an hour the server would
 * then refuse to speak on would be a control that does not behave.
 */
export const CHOOSABLE_HOURS = DIGEST_HOURS;
