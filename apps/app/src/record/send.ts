import type { TaskStatus } from '@trellis/domain';

import type { AnswerLog } from '../model/answer-log';
import {
  deliveryKey,
  sendableOf,
  settledWithoutAsking,
  stillOwed,
  withDelivery,
  type Delivery,
  type Outbox,
  type Sendable,
} from './outbox';

export type SendOutcome =
  | { readonly kind: 'written' }
  | { readonly kind: 'repeat' }
  | { readonly kind: 'refused'; readonly reason: string }
  | { readonly kind: 'unreachable' };

export type PostStatus = (sendable: Sendable) => Promise<SendOutcome>;

export interface DrainResult {
  readonly outbox: Outbox;
  readonly owing: boolean;
}

export async function drain(
  log: AnswerLog,
  outbox: Outbox,
  statusOf: (taskId: string) => TaskStatus | null,
  postStatus: PostStatus,
): Promise<DrainResult> {
  let current = outbox;
  const owed = stillOwed(log, outbox);

  for (const record of owed) {
    const sendable = sendableOf(record);
    if (sendable === null) continue;

    const delivery = await deliveryFor(record.taskId, sendable, statusOf, postStatus);
    if (delivery === null) return { outbox: current, owing: true };
    current = withDelivery(current, deliveryKey(record), delivery);
  }

  return { outbox: current, owing: stillOwed(log, current).length > 0 };
}

async function deliveryFor(
  taskId: string,
  sendable: Sendable,
  statusOf: (taskId: string) => TaskStatus | null,
  postStatus: PostStatus,
): Promise<Delivery | null> {
  const believed = statusOf(taskId);
  if (believed !== null) {
    const settled = settledWithoutAsking(believed, sendable);
    if (settled !== null) return settled;
  }

  const outcome = await postStatus(sendable);
  if (outcome.kind === 'unreachable') return null;
  return outcome.kind === 'refused' ? { refused: outcome.reason } : 'sent';
}
