import { NOTIFICATION_CHANNELS, type AndroidImportance } from '@trellis/domain';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';

import type { Notification } from './message.js';

// Android takes a notification's loudness from the channel the app created and ignores what the payload asks for, so priority decides only whether the handset is woken: https://developer.android.com/develop/ui/views/notifications/channels
const PRIORITY_BY_IMPORTANCE: Readonly<Record<AndroidImportance, 'default' | 'high'>> = {
  low: 'default',
  default: 'default',
  high: 'high',
};

export interface PushTicket {
  readonly id: string;
  readonly token: string;
}

export interface PushOutcome {
  readonly accepted: number;
  readonly tickets: readonly PushTicket[];
  // Expo answers DeviceNotRegistered when the app was uninstalled or the token rotated, and the sender has to stop sending to that token: https://docs.expo.dev/push-notifications/sending-notifications/
  readonly deadTokens: readonly string[];
  readonly failures: readonly string[];
}

export type PushSender = (
  message: Notification,
  tokens: readonly string[],
  profileId: string,
) => Promise<PushOutcome>;

function pushPayload(message: Notification, token: string): ExpoPushMessage {
  const channel = NOTIFICATION_CHANNELS[message.channel];
  return {
    to: token,
    title: message.title,
    ...(message.body === null ? {} : { body: message.body }),
    data: { channel: message.channel, garden_space_id: message.gardenSpaceId },
    channelId: message.channel,
    priority: PRIORITY_BY_IMPORTANCE[channel.androidImportance],
    interruptionLevel: channel.iosInterruptionLevel,
    // Expo plays the default tone for 'default' and delivers silently for null: https://docs.expo.dev/push-notifications/sending-notifications/
    sound: channel.sound ? 'default' : null,
  };
}

function readTicket(ticket: ExpoPushTicket, token: string): PushOutcome {
  if (ticket.status === 'ok') {
    return { accepted: 1, tickets: [{ id: ticket.id, token }], deadTokens: [], failures: [] };
  }
  if (ticket.details?.error === 'DeviceNotRegistered') {
    return {
      accepted: 0,
      tickets: [],
      deadTokens: [ticket.details.expoPushToken ?? token],
      failures: [],
    };
  }
  return { accepted: 0, tickets: [], deadTokens: [], failures: [ticket.message] };
}

function foldOutcomes(outcomes: readonly PushOutcome[]): PushOutcome {
  return {
    accepted: outcomes.reduce((total, one) => total + one.accepted, 0),
    tickets: outcomes.flatMap((one) => one.tickets),
    deadTokens: outcomes.flatMap((one) => one.deadTokens),
    failures: outcomes.flatMap((one) => one.failures),
  };
}

// Expo takes at most 100 messages per request and returns one ticket per message in the order they were sent: https://docs.expo.dev/push-notifications/sending-notifications/
async function sendEveryChunk(
  expo: Expo,
  payloads: readonly ExpoPushMessage[],
  tokens: readonly string[],
): Promise<readonly PushOutcome[]> {
  const outcomes: PushOutcome[] = [];
  for (const chunk of expo.chunkPushNotifications([...payloads])) {
    const tickets = await expo.sendPushNotificationsAsync(chunk);
    const offset = outcomes.length;
    tickets.forEach((ticket, index) => {
      outcomes.push(readTicket(ticket, tokens[offset + index] ?? ''));
    });
  }
  return outcomes;
}

// Expo requires an access token only when the project has enhanced push security switched on: https://docs.expo.dev/push-notifications/sending-notifications/
export function createPushSender(accessToken?: string): PushSender {
  const expo = new Expo(accessToken === undefined ? {} : { accessToken });

  return async (message, tokens) => {
    const malformed = tokens.filter((token) => !Expo.isExpoPushToken(token));
    const live = tokens.filter((token) => Expo.isExpoPushToken(token));
    const payloads = live.map((token) => pushPayload(message, token));
    const sent = await sendEveryChunk(expo, payloads, live);
    return foldOutcomes([
      ...sent,
      { accepted: 0, tickets: [], deadTokens: malformed, failures: [] },
    ]);
  };
}
