import { NOTIFICATION_CHANNELS, type AndroidImportance } from '@trellis/domain';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';

import type { Notification } from './message.js';

/**
 * The push service, which is the one part of this slice that leaves the
 * building.
 *
 * Expo Push rather than Firebase and APNs directly, which is plan section
 * 1.2.2's reason for Expo in the first place: one service and one token for
 * both platforms, against two SDKs wired together. The official server library
 * rather than a hand-rolled POST, because it already knows the two things this
 * would otherwise have to re-derive, which are the hundred-message chunk limit
 * and the shape of a ticket.
 *
 * Everything above this file decides in pure TypeScript and hands down a
 * `Notification`. This is where one becomes a message on a wire, and it is
 * therefore the only file here that can fail for a reason nobody wrote.
 */

/**
 * How Android's own importance maps onto the two priorities the push service
 * takes.
 *
 * The priority is a delivery hint and the channel is the loudness. Android
 * reads the importance off the channel the phone created and ignores anything
 * the payload asks for, so `channelId` is what actually decides how a
 * notification behaves; `priority` decides only whether the handset is woken to
 * receive it. High for the interrupt, so a frost warning is not held in a
 * batch, and the service's own default for both digests.
 */
const PRIORITY_BY_IMPORTANCE: Readonly<Record<AndroidImportance, 'default' | 'high'>> = {
  low: 'default',
  default: 'default',
  high: 'high',
};

/** What one send did, in the terms the caller has to act on. */
export interface PushOutcome {
  /** How many handsets the service accepted the message for. */
  readonly accepted: number;
  /**
   * The tokens the service says are dead.
   *
   * `DeviceNotRegistered` is the platform reporting that the app was
   * uninstalled, the token rotated, or the handset was restored elsewhere.
   * Migration 0012 says deleting the row is the sender's job and that this is
   * the only way one ever leaves.
   */
  readonly deadTokens: readonly string[];
  /** Anything else the service refused, in its own words, for the pass summary. */
  readonly failures: readonly string[];
}

/** Sending one message to every address a gardener has. */
export type PushSender = (message: Notification, tokens: readonly string[]) => Promise<PushOutcome>;

/**
 * Turns one composed notification into the payload the service takes.
 *
 * The pure half of this file, and the half worth holding: every field below is
 * read off `NOTIFICATION_CHANNELS` rather than chosen here, so a channel the
 * phone creates at one importance cannot be sent at another.
 *
 * @param message - What to say.
 * @param token - The address to say it to.
 * @returns The payload.
 */
export function pushPayload(message: Notification, token: string): ExpoPushMessage {
  const channel = NOTIFICATION_CHANNELS[message.channel];
  return {
    to: token,
    title: message.title,
    // The service takes no body at all rather than an empty one, so a title on
    // its own stays a title on its own.
    ...(message.body === null ? {} : { body: message.body }),
    // Where tapping it lands. A space's task list, never an individual task,
    // per plan section 2.4, and the channel so the phone can tell a frost
    // warning from a morning message without parsing the words.
    data: { channel: message.channel, garden_space_id: message.gardenSpaceId },
    channelId: message.channel,
    priority: PRIORITY_BY_IMPORTANCE[channel.androidImportance],
    interruptionLevel: channel.iosInterruptionLevel,
    // `null` is the service's own way of saying silent, and it is what makes
    // the quiet digest quiet on iOS, where there is no channel to carry it.
    sound: channel.sound ? 'default' : null,
  };
}

/** Reads one ticket, and says which of the three things it was. */
function readTicket(ticket: ExpoPushTicket, token: string): PushOutcome {
  if (ticket.status === 'ok') return { accepted: 1, deadTokens: [], failures: [] };
  if (ticket.details?.error === 'DeviceNotRegistered') {
    return { accepted: 0, deadTokens: [ticket.details.expoPushToken ?? token], failures: [] };
  }
  return { accepted: 0, deadTokens: [], failures: [ticket.message] };
}

/** Folds every ticket from one send into one answer. */
function foldOutcomes(outcomes: readonly PushOutcome[]): PushOutcome {
  return {
    accepted: outcomes.reduce((total, one) => total + one.accepted, 0),
    deadTokens: outcomes.flatMap((one) => one.deadTokens),
    failures: outcomes.flatMap((one) => one.failures),
  };
}

/**
 * Sends every chunk and reads every ticket, in the order the messages went.
 *
 * The service returns one ticket per message and the library chunks in order,
 * so the ticket for the nth message is the nth ticket overall. The offset is
 * what keeps that true across a second chunk, which is the bug a per-chunk
 * index would introduce at the hundred-and-first handset and nowhere before it.
 */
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

/**
 * Opens a sender against the push service.
 *
 * The access token is optional because the service only requires one when the
 * project has enhanced security switched on, which is a setting on the Expo
 * account rather than anything this repository controls. Passing an absent one
 * is the same as not passing one.
 *
 * @param accessToken - The Expo access token, or undefined where the project
 *   does not require one.
 * @returns A sender.
 */
export function createPushSender(accessToken?: string): PushSender {
  const expo = new Expo(accessToken === undefined ? {} : { accessToken });

  return async (message, tokens) => {
    // A token the library does not recognise never reaches the service, and it
    // is dead by definition: the shape is the service's own and a string that
    // is not it cannot address a handset. Reporting it as dead is what gets the
    // row deleted rather than retried every morning for ever.
    const malformed = tokens.filter((token) => !Expo.isExpoPushToken(token));
    const live = tokens.filter((token) => Expo.isExpoPushToken(token));
    const payloads = live.map((token) => pushPayload(message, token));
    const sent = await sendEveryChunk(expo, payloads, live);
    return foldOutcomes([...sent, { accepted: 0, deadTokens: malformed, failures: [] }]);
  };
}
