import { NOTIFICATION_POLICY } from './constants.js';
import type { NotificationChannel } from './generated/enums.js';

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
