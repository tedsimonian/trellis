import { z } from 'zod';

import type { WireCandidate } from '../generated/seeded-season';
import { answerKey, type AnswerLog, type AnswerRecord } from '../model/answer-log';
import { mappedCard, mappedTaskId, type IdMap } from './account-ids';

const deliverySchema = z.union([z.literal('sent'), z.strictObject({ refused: z.string().min(1) })]);

export type Delivery = z.infer<typeof deliverySchema>;

const outboxSchema = z.record(z.string(), deliverySchema);

export type Outbox = z.infer<typeof outboxSchema>;

export interface Sendable {
  readonly task_key: string;
  readonly occurred_at: string;
  readonly answer: AnswerRecord['answer'];
  readonly answered_on: string;
  readonly effective_on: string | null;
  readonly source: string | null;
  readonly last_of_it: boolean | null;
  readonly card: WireCandidate | null;
}

export interface SendingGround {
  readonly ids: IdMap;
  readonly heldSpaces: ReadonlySet<string>;
  readonly heldPlantings: ReadonlySet<string>;
  readonly cardOf: (taskId: string) => WireCandidate | null;
}

function unpublished(
  id: string | undefined,
  held: ReadonlySet<string>,
  published: ReadonlyMap<string, string>,
): boolean {
  return id !== undefined && held.has(id) && !published.has(id);
}

// Decision 0039: why an answer waits for its space and its planting to reach the account.
export function awaitsTheAccount(record: AnswerRecord, ground: SendingGround): boolean {
  const [space, planting] = record.taskId.split(':');
  return (
    unpublished(space, ground.heldSpaces, ground.ids.spaces) ||
    unpublished(planting, ground.heldPlantings, ground.ids.plantings)
  );
}

type DoneFields = Pick<Sendable, 'effective_on' | 'source' | 'last_of_it'>;

const NOT_DONE: DoneFields = { effective_on: null, source: null, last_of_it: null };

function doneFields(record: AnswerRecord): DoneFields {
  if (record.answer !== 'done') return NOT_DONE;
  return {
    effective_on: record.effectiveOn,
    source: record.source,
    last_of_it: record.lastOfIt ?? null,
  };
}

export function sendableOf(record: AnswerRecord, ground: SendingGround): Sendable {
  const card = ground.cardOf(record.taskId);
  return {
    task_key: mappedTaskId(record.taskId, ground.ids),
    occurred_at: record.occurredAt,
    answer: record.answer,
    answered_on: record.answeredOn,
    ...doneFields(record),
    card: card === null ? null : mappedCard(card, ground.ids),
  };
}

export function stillOwed(log: AnswerLog, outbox: Outbox): readonly AnswerRecord[] {
  return log.filter((record) => outbox[answerKey(record)] === undefined);
}

export function withDeliveries(outbox: Outbox, delivered: Outbox): Outbox {
  return Object.keys(delivered).length === 0 ? outbox : { ...outbox, ...delivered };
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
    const delivery = outbox[answerKey(record)];
    if (delivery !== undefined && delivery !== 'sent') {
      found.push({ record, reason: delivery.refused });
    }
  }
  return found;
}
