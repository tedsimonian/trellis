import { Expo, type ExpoPushReceipt } from 'expo-server-sdk';

import type { AnnouncedTicket } from './announce-tickets.js';

interface ReceiptOutcome {
  readonly deadTokenHashes: readonly string[];
  readonly failures: readonly string[];
}

export type ReceiptReader = (tickets: readonly AnnouncedTicket[]) => Promise<ReceiptOutcome>;

function isDeadDevice(receipt: ExpoPushReceipt): boolean {
  return receipt.status === 'error' && receipt.details?.error === 'DeviceNotRegistered';
}

// Expo keeps a receipt for a day and has none yet for a ticket it is still working on, so an absent receipt is silence rather than failure: https://docs.expo.dev/push-notifications/sending-notifications/
function readReceipts(
  receipts: Readonly<Record<string, ExpoPushReceipt>>,
  tickets: readonly AnnouncedTicket[],
): ReceiptOutcome {
  const deadTokenHashes: string[] = [];
  const failures: string[] = [];
  for (const ticket of tickets) {
    const receipt = receipts[ticket.id];
    if (receipt === undefined || receipt.status === 'ok') continue;
    if (isDeadDevice(receipt)) deadTokenHashes.push(ticket.token_hash);
    else failures.push(receipt.message);
  }
  return { deadTokenHashes, failures };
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
