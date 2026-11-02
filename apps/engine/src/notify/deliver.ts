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

import { readPushTokens } from '../read/recipients.js';
import { forgetDeadTokens } from '../write/push-devices.js';
import type { EngineClient } from '../supabase.js';
import { localHourIn, zonedDayBounds } from '../timezone.js';
import type { Notification } from './message.js';
import type { PushOutcome, PushSender } from './push.js';

export type DeliveryOutcome =
  | { readonly kind: 'sent'; readonly handsets: number; readonly failures: readonly string[] }
  | { readonly kind: 'quiet-hours' }
  | { readonly kind: 'not-wanted' }
  | { readonly kind: 'no-device' }
  | { readonly kind: 'budget-spent' };

export interface Recipient {
  readonly profileId: string;
  readonly timeZone: string;
  readonly answers: NotificationAnswers;
}

const claimSchema = z.boolean();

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

function summaryOf(message: Notification): string {
  return message.body === null ? message.title : `${message.title} ${message.body}`;
}

function isHeldBackNow(channel: NotificationChannel, timeZone: string, at: Date): boolean {
  if (!NOTIFICATION_CHANNELS[channel].heldByQuietHours) return false;
  return insideQuietHours(localHourIn(timeZone, at));
}

function isWantedBy(channel: NotificationChannel, answers: NotificationAnswers): boolean {
  return notificationIsWanted(NOTIFICATION_KIND_BY_CHANNEL[channel], answers);
}

function sentOutcome(pushed: PushOutcome): DeliveryOutcome {
  return { kind: 'sent', handsets: pushed.accepted, failures: pushed.failures };
}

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
  if (tokens.length === 0) return { kind: 'no-device' };

  if (!(await claim(client, message, recipient, at))) return { kind: 'budget-spent' };

  const pushed = await push(message, tokens, recipient.profileId);
  await forgetDeadTokens(client, pushed.deadTokens);
  return sentOutcome(pushed);
}
