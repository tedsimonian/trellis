import { send } from '@trellis/db/postgrest';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_KIND_BY_CHANNEL,
  NOTIFICATION_POLICY,
  insideQuietHours,
  notificationIsWanted,
  type NotificationAnswers,
  type NotificationChannel,
} from '@trellis/domain';
import { z } from 'zod';

import { forgetDeadTokens, readPushTokens } from '../read/reach.js';
import type { EngineClient } from '../supabase.js';
import { localHourIn, zonedDayBounds } from '../timezone.js';
import type { Notification } from './message.js';
import type { PushOutcome, PushSender } from './push.js';

/**
 * Getting one composed message to one gardener, and everything that can stop it.
 *
 * Five things stand between a message and a handset, and they are checked in
 * this order because each is cheaper than the next: quiet hours and whether the
 * gardener wants this kind at all, both of which are arithmetic over what the
 * caller already holds; having an address at all, which is one read; the day's
 * budget, which is one call; and the push service, which is a request that
 * leaves the building.
 *
 * The gardener's own answer is checked here rather than at either caller,
 * because this is the one place every message passes through and a gate a
 * caller has to remember is a gate the next caller forgets. The captain's
 * playtest of 11 September 2026 is why it exists at all: the frost warning was
 * gated by nothing, so it was the one thing the product sent that nobody could
 * turn off.
 *
 * The budget is claimed before the message is sent and not after. A crash
 * between the two then costs a message rather than producing a second one, and
 * only one of those is recoverable by the person affected: a missing morning
 * message is followed by tomorrow's, and a duplicate is the exact failure the
 * whole budget exists to prevent. `record_notification` says the same thing in
 * its own comment, because that is where the ordering is enforced.
 */

/** Why a message was not sent, or that it was. */
export type DeliveryOutcome =
  | { readonly kind: 'sent'; readonly handsets: number; readonly failures: readonly string[] }
  | { readonly kind: 'quiet-hours' }
  | { readonly kind: 'not-wanted' }
  | { readonly kind: 'no-device' }
  | { readonly kind: 'budget-spent' };

/** What one delivery needs to know about the gardener it is for. */
export interface Recipient {
  readonly profileId: string;
  /** Their own timezone, which quiet hours and the day's budget are counted on. */
  readonly timeZone: string;
  /**
   * What they have said about each kind of message.
   *
   * Required rather than optional, so a caller that has not read the answers
   * fails to compile rather than sending something the gardener switched off.
   * An empty object is a real answer and means they have answered nothing,
   * which `notificationIsWanted` reads as each kind's own declared default.
   */
  readonly answers: NotificationAnswers;
}

/** What `record_notification` answers: whether the claim was granted. */
const claimSchema = z.boolean();

/**
 * Claims the send, which is the ledger write and both of its refusals.
 *
 * The two budget arguments travel together and are null for a channel that
 * spends no budget, which is the interrupt. The function refuses a caller that
 * supplies one without the other, because that is a caller halfway through
 * deciding.
 */
async function claim(
  client: EngineClient,
  message: Notification,
  recipient: Recipient,
  at: Date,
): Promise<boolean> {
  const spends = NOTIFICATION_CHANNELS[message.channel].spendsDailyBudget;
  const day = zonedDayBounds(recipient.timeZone, at);
  const { data } = await send('record_notification', () =>
    client.rpc('record_notification', {
      p_profile: recipient.profileId,
      p_channel: message.channel,
      p_summary: summaryOf(message),
      p_tasks: [...message.taskIds],
      p_day_start: spends ? day.start.toISOString() : null,
      p_daily_cap: spends ? NOTIFICATION_POLICY.maxDigestsPerDay : null,
    }),
  );
  return claimSchema.parse(data);
}

/**
 * What the ledger records of what was said.
 *
 * The words themselves, joined the way the phone shows them. `payload_summary`
 * is the only record of what a gardener was actually told, because a
 * notification cannot be recalled and a message reconstructed later from
 * today's crop record would say something the gardener never read. It is the
 * same argument plan section 4.5 makes for writing the diary rather than
 * deriving it.
 */
function summaryOf(message: Notification): string {
  return message.body === null ? message.title : `${message.title} ${message.body}`;
}

/**
 * Whether the product is staying silent for this gardener right now.
 *
 * The quiet-hours window is 21:00 to 07:00 on the gardener's own clock, never
 * the device's, and only the two digests are held by it. The interrupt is not:
 * the design system says it breaks a Focus, and something that breaks a Focus
 * and then waits until seven for a frost that is tonight would be neither of
 * the two things it claims to be.
 *
 * @param channel - Which of the three this message is on.
 * @param timeZone - The gardener's own timezone.
 * @param at - The instant.
 * @returns True where nothing may be said.
 */
export function isHeldBackNow(channel: NotificationChannel, timeZone: string, at: Date): boolean {
  if (!NOTIFICATION_CHANNELS[channel].heldByQuietHours) return false;
  return insideQuietHours(localHourIn(timeZone, at));
}

/**
 * Whether the gardener wants what this channel carries.
 *
 * The channel is what a message is sent on and the kind is what a gardener
 * answers about, and `NOTIFICATION_KIND_BY_CHANNEL` is the one mapping between
 * them: the two digest channels are one morning message and are answered
 * together, because a gardener who asked for the daily message did not ask for
 * it on quiet days alone.
 *
 * @param channel - Which of the three this message is on.
 * @param answers - What the gardener has said.
 * @returns True where the product may send it.
 */
export function isWantedBy(channel: NotificationChannel, answers: NotificationAnswers): boolean {
  return notificationIsWanted(NOTIFICATION_KIND_BY_CHANNEL[channel], answers);
}

/** The outcome a send produced, read off the push service's own answer. */
function sentOutcome(pushed: PushOutcome): DeliveryOutcome {
  return { kind: 'sent', handsets: pushed.accepted, failures: pushed.failures };
}

/**
 * Delivers one message to one gardener.
 *
 * @param client - The database client.
 * @param push - The push service.
 * @param message - What to say, already decided and worded.
 * @param recipient - Who to say it to.
 * @param at - The instant, injected like every clock read in this service.
 * @returns What happened, including the reasons nothing did.
 */
export async function deliver(
  client: EngineClient,
  push: PushSender,
  message: Notification,
  recipient: Recipient,
  at: Date,
): Promise<DeliveryOutcome> {
  if (isHeldBackNow(message.channel, recipient.timeZone, at)) return { kind: 'quiet-hours' };
  if (!isWantedBy(message.channel, recipient.answers)) return { kind: 'not-wanted' };

  const tokens = await readPushTokens(client, recipient.profileId);
  // No handset is not a failure. Permission is asked after the first task is
  // completed rather than at launch, so a gardener who has not finished one yet
  // has no address and is not owed a message.
  if (tokens.length === 0) return { kind: 'no-device' };

  if (!(await claim(client, message, recipient, at))) return { kind: 'budget-spent' };

  const pushed = await push(message, tokens);
  await forgetDeadTokens(client, pushed.deadTokens);
  return sentOutcome(pushed);
}
