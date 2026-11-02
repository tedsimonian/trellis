import { Expo, type ExpoPushReceipt } from 'expo-server-sdk';

import type { PushTicket } from './push.js';

interface ReceiptOutcome {
  readonly deadTokens: readonly string[];
  readonly failures: readonly string[];
}

export type ReceiptReader = (tickets: readonly PushTicket[]) => Promise<ReceiptOutcome>;

function isDeadDevice(receipt: ExpoPushReceipt): boolean {
  return receipt.status === 'error' && receipt.details?.error === 'DeviceNotRegistered';
}

// Expo keeps a receipt for a day and has none yet for a ticket it is still working on, so an absent receipt is silence rather than failure: https://docs.expo.dev/push-notifications/sending-notifications/
function readReceipts(
  receipts: Readonly<Record<string, ExpoPushReceipt>>,
  tickets: readonly PushTicket[],
): ReceiptOutcome {
  const deadTokens: string[] = [];
  const failures: string[] = [];
  for (const ticket of tickets) {
    const receipt = receipts[ticket.id];
    if (receipt === undefined || receipt.status === 'ok') continue;
    if (isDeadDevice(receipt)) deadTokens.push(ticket.token);
    else failures.push(receipt.message);
  }
  return { deadTokens, failures };
}

export function createReceiptReader(accessToken?: string): ReceiptReader {
  const expo = new Expo(accessToken === undefined ? {} : { accessToken });

  return async (tickets) => {
    const receipts: Record<string, ExpoPushReceipt> = {};
    for (const ids of expo.chunkPushNotificationReceiptIds(tickets.map((ticket) => ticket.id))) {
      Object.assign(receipts, await expo.getPushNotificationReceiptsAsync(ids));
    }
    return readReceipts(receipts, tickets);
  };
}
