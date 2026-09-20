import {
  statusChangeVerdict,
  type StatusActor,
  type StatusReason,
  type TaskStatus,
} from '@trellis/domain';
import { z } from 'zod';

import type { AnswerLog, AnswerRecord } from '../model/answer-log';

const deliverySchema = z.union([z.literal('sent'), z.strictObject({ refused: z.string().min(1) })]);

export type Delivery = z.infer<typeof deliverySchema>;

const outboxSchema = z.record(z.string(), deliverySchema);

export type Outbox = z.infer<typeof outboxSchema>;

export function deliveryKey(record: AnswerRecord): string {
  return `${record.taskId}:${record.occurredAt}`;
}

export interface Sendable {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly actor: StatusActor;
  readonly reason: StatusReason;
  readonly effectiveAt: string;
}

const ACTOR: StatusActor = 'user';

export function sendableOf(record: AnswerRecord): Sendable | null {
  if (record.answer === 'not-today' || record.answer === 'not-yet') return null;
  if (record.answer === 'declined') {
    return {
      taskId: record.taskId,
      status: 'expired',
      actor: ACTOR,
      reason: 'user_declined',
      effectiveAt: record.occurredAt,
    };
  }
  return {
    taskId: record.taskId,
    status: 'completed',
    actor: ACTOR,
    reason: 'user_completed',
    effectiveAt: `${record.effectiveOn}T00:00:00.000Z`,
  };
}

export function stillOwed(log: AnswerLog, outbox: Outbox): readonly AnswerRecord[] {
  return log.filter(
    (record) => sendableOf(record) !== null && outbox[deliveryKey(record)] === undefined,
  );
}

export function settledWithoutAsking(from: TaskStatus, sendable: Sendable): Delivery | null {
  const verdict = statusChangeVerdict(from, sendable.status, sendable.actor);
  if (verdict === 'change') return null;
  if (verdict === 'repeat') return 'sent';
  return { refused: `this job is already ${from}` };
}

export function withDelivery(outbox: Outbox, key: string, delivery: Delivery): Outbox {
  return { ...outbox, [key]: delivery };
}

export function outboxFrom(stored: string | null): Outbox {
  if (stored === null) return {};
  try {
    return outboxSchema.parse(JSON.parse(stored));
  } catch {
    return {};
  }
}

export function refusals(
  log: AnswerLog,
  outbox: Outbox,
): readonly { readonly record: AnswerRecord; readonly reason: string }[] {
  const found: { record: AnswerRecord; reason: string }[] = [];
  for (const record of log) {
    const delivery = outbox[deliveryKey(record)];
    if (delivery !== undefined && delivery !== 'sent') {
      found.push({ record, reason: delivery.refused });
    }
  }
  return found;
}
