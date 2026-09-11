import { NOTIFICATION_POLICY } from './constants.js';
import type { NotificationChannel, NotificationKind } from './generated/enums.js';

/**
 * What each notification channel is, as both ends of the product need it.
 *
 * The phone creates one Android channel per value at first launch, because
 * Android reads an importance off the channel and ignores anything the payload
 * asks for. The server names a channel on every push it sends. So the table has
 * to be one table: a channel the phone created at low importance and the server
 * sent as high is a frost warning posted silently, and nothing anywhere would
 * report it.
 *
 * The three channels and their levels are the design system's own, from the
 * notification scenario. They are not tuning: a single digest that fires loudly
 * on a day with nothing to do is muted within a fortnight, and muting it takes
 * the frost interrupt down with it. Which level is used is decided by whether
 * there is work, never by how much attention the product would like.
 */

/**
 * How loudly Android posts a channel.
 *
 * Named rather than numbered, because the platform's own constants are integers
 * whose meaning is in a header file. The phone maps these three onto
 * `AndroidImportance`, and the server maps them onto the two priorities the push
 * service accepts.
 */
export type AndroidImportance = 'low' | 'default' | 'high';

/**
 * How iOS treats a notification when it arrives.
 *
 * Apple's own vocabulary, and the design system names all three of these by
 * name. `time-sensitive` is the one that breaks a Focus, and it needs the
 * entitlement of the same name: without it the interrupt degrades to `active`,
 * which is a frost warning that waits behind a Focus.
 */
export type IosInterruptionLevel = 'passive' | 'active' | 'time-sensitive';

/** Everything one channel is. */
export interface NotificationChannelSpec {
  /** How loudly Android posts it. */
  readonly androidImportance: AndroidImportance;
  /** How iOS treats it. */
  readonly iosInterruptionLevel: IosInterruptionLevel;
  /** Whether it makes a sound. */
  readonly sound: boolean;
  /**
   * Whether a send on this channel spends one of the day's digest budget.
   *
   * The interrupt does not, which is plan section 2.4's "bypasses the daily
   * cap". It cannot: it fires on a change in the weather with an open task, and
   * a frost that arrives after the morning message is the one thing the budget
   * must not hold back.
   */
  readonly spendsDailyBudget: boolean;
  /**
   * Whether quiet hours hold this channel back.
   *
   * The digest yes, the interrupt no. Section 2.4 states quiet hours and states
   * that the interrupt breaks through, and the design system says the interrupt
   * "breaks a Focus". A channel that breaks a Focus and then waits until seven
   * for a frost that is tonight would be neither of the two things it claims to
   * be, so the interrupt ignores them and the digest never does.
   */
  readonly heldByQuietHours: boolean;
}

/**
 * The three channels, and there is no fourth.
 *
 * A `Record` over the enumeration, so adding a channel to the catalogue fails
 * to compile until both the phone and the server have been told what it is.
 */
export const NOTIFICATION_CHANNELS: Readonly<Record<NotificationChannel, NotificationChannelSpec>> =
  {
    'digest.quiet': {
      androidImportance: 'low',
      iosInterruptionLevel: 'passive',
      sound: false,
      spendsDailyBudget: true,
      heldByQuietHours: true,
    },
    'digest.active': {
      androidImportance: 'default',
      iosInterruptionLevel: 'active',
      sound: true,
      spendsDailyBudget: true,
      heldByQuietHours: true,
    },
    'frost.interrupt': {
      androidImportance: 'high',
      iosInterruptionLevel: 'time-sensitive',
      sound: true,
      spendsDailyBudget: false,
      heldByQuietHours: false,
    },
  };

/**
 * Whether an hour of somebody's own day falls inside quiet hours.
 *
 * The window wraps midnight, which is why this is a function rather than a
 * comparison written at each call site: 21 to 7 is "at or after 21, or before
 * 7", and the obvious `>= start && < end` reading of those two numbers is
 * empty.
 *
 * @param localHour - The hour of the gardener's own day, 0 to 23.
 * @returns True where the product stays silent.
 */
export function insideQuietHours(localHour: number): boolean {
  const { quietHoursStartLocal, quietHoursEndLocal } = NOTIFICATION_POLICY;
  return localHour >= quietHoursStartLocal || localHour < quietHoursEndLocal;
}

/**
 * Every hour of the day the daily message may be delivered on.
 *
 * The stored preference is an hour of the local day and the column accepts all
 * twenty-four, because a check constraint that also knew about quiet hours
 * would be a second copy of them. This is the one list, and both the screen that
 * offers the choice and the sweep that honours it read it: a gardener cannot
 * choose an hour the product would then refuse to speak on.
 */
export const DIGEST_HOURS: readonly number[] = Array.from({ length: 24 }, (_, hour) => hour).filter(
  (hour) => !insideQuietHours(hour),
);

/**
 * What a kind of message is, as the product has to know it to send one.
 *
 * A kind is what a gardener turns on and off, and it sits one level above a
 * channel: the daily message is one kind on two channels, because a quiet day
 * and a busy one are the same message posted at two importance levels. So the
 * gardener answers about kinds and the sender posts on channels, and
 * `NOTIFICATION_KIND_BY_CHANNEL` below is the one mapping between them.
 *
 * Only what the sender has to know is here, which is the opening position and
 * whether the chosen hour governs it. What the row is called is copy, so it
 * lives in the app's own notification copy module beside every other sentence
 * the settings view says, where the voice gates already reach it. Both tables
 * are total over the enumeration, so a kind added to the catalogue fails to
 * compile until somebody has said what it is called, whether it starts on and
 * when it arrives.
 */
export interface NotificationKindSpec {
  /**
   * Whether a gardener who has never answered gets this one.
   *
   * The answer is stored as a row per gardener per kind, and no row means this.
   * So the default is the product's own opening position rather than a fallback
   * for a missing value, and it is read in three places that have to agree: the
   * migration's backfill, the screen that draws the row, and the sweep that
   * decides whether to send.
   */
  readonly enabledByDefault: boolean;
  /**
   * Whether this kind arrives at the hour the gardener chose.
   *
   * `profiles.digest_hour_local` is one hour for the account, and it governs
   * the digest alone: a frost warning fires on the night the frost falls and
   * cannot wait for a morning. So the settings view draws the hour under the
   * one kind that hour is about, and reads that from here rather than naming a
   * kind in the screen. A kind added to the catalogue has to say which it is,
   * which is what stops the hour quietly claiming to govern something it does
   * not.
   *
   * It records what the sender already does and invents no scheduling: nothing
   * here gives a kind an hour of its own.
   */
  readonly deliveredAtTheChosenHour: boolean;
}

/**
 * Every kind of message the product sends, and there is no other.
 *
 * Both start on, which is the posture the product already had before a gardener
 * could answer at all: `profiles.daily_digest_enabled` defaults to true, and the
 * frost warning could not be turned off. What changes is that both answers are
 * now the gardener's, not that either arrives switched off.
 */
export const NOTIFICATION_KINDS: Readonly<Record<NotificationKind, NotificationKindSpec>> = {
  daily_message: { enabledByDefault: true, deliveredAtTheChosenHour: true },
  frost_warning: { enabledByDefault: true, deliveredAtTheChosenHour: false },
};

/**
 * Which kind each channel carries.
 *
 * A `Record` over the channels rather than a list of channels on each kind,
 * because a channel carries exactly one kind and a kind may have several: read
 * the other way round a channel could be left out of every list and nothing
 * would say so. So a channel added to the catalogue fails to compile until
 * somebody has said which switch turns it off, which is the one thing that
 * keeps "every notification is adjustable" true as the product grows.
 */
export const NOTIFICATION_KIND_BY_CHANNEL: Readonly<Record<NotificationChannel, NotificationKind>> =
  {
    'digest.quiet': 'daily_message',
    'digest.active': 'daily_message',
    'frost.interrupt': 'frost_warning',
  };

/**
 * What one gardener has said, keyed by kind.
 *
 * Partial, because an answer is a row per gardener per kind and a gardener has
 * answered none of them until they open the settings view: absence is the
 * ordinary case rather than an edge of it. `notificationIsWanted` below is the
 * one reading of that silence, and it is here rather than at either end because
 * the phone draws the answer and the server acts on it.
 */
export type NotificationAnswers = Readonly<Partial<Record<NotificationKind, boolean>>>;

/**
 * What the gardener has said about one kind, where nothing said is the default.
 *
 * The stored answers are a row per kind and a gardener has answered none of
 * them until they open the view, so absence is the ordinary case rather than an
 * edge of it. That is the same shape `planting_supply_marks` already takes, and
 * it is what lets a kind be added without a migration writing a row onto every
 * profile that exists.
 *
 * One function rather than the comparison written at each call site, because
 * the phone draws the answer and the server acts on it and the two cannot be
 * allowed to read the same absence differently.
 *
 * @param kind - The kind being asked about.
 * @param answers - Whatever the gardener has answered, keyed by kind.
 * @returns True where the product may send it.
 */
export function notificationIsWanted(
  kind: NotificationKind,
  answers: NotificationAnswers,
): boolean {
  return answers[kind] ?? NOTIFICATION_KINDS[kind].enabledByDefault;
}
