import { z } from 'zod';

import type { WireCandidate } from '../model/wire-season';
import { answerKey, type AnswerLog, type AnswerRecord, type SowAgain } from '../model/answer-log';
import { mappedCard, mappedSowAgain, mappedTaskId, type AccountIdMap } from './account-ids';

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
  readonly every_day: boolean | null;
  readonly card: WireCandidate | null;
  readonly sow_again: SowAgain | null;
}

export interface SendingGround {
  readonly ids: AccountIdMap;
  readonly nameableSpaces: ReadonlySet<string>;
  readonly nameablePlantings: ReadonlySet<string>;
  readonly cardOf: (taskId: string) => WireCandidate | null;
}

/**
 * Holds an answer back while its space or planting can still be given an account id, because sending
 * it sooner would name the card in a way no other phone can.
 */
export function awaitsTheAccount(record: AnswerRecord, ground: SendingGround): boolean {
  const [space = '', planting = ''] = record.taskId.split(':');
  return ground.nameableSpaces.has(space) || ground.nameablePlantings.has(planting);
}

type DoneFields = Pick<Sendable, 'effective_on' | 'source' | 'last_of_it' | 'every_day'>;

const NOT_DONE: DoneFields = {
  effective_on: null,
  source: null,
  last_of_it: null,
  every_day: null,
};

function doneFields(record: AnswerRecord): DoneFields {
  if (record.answer !== 'done') return NOT_DONE;
  return {
    effective_on: record.effectiveOn,
    source: record.source,
    last_of_it: record.lastOfIt ?? null,
    every_day: record.everyDay ?? null,
  };
}

function sowAgainOf(record: AnswerRecord, ids: AccountIdMap): SowAgain | null {
  if (record.answer !== 'not-yet' || record.sowAgain === undefined) return null;
  return mappedSowAgain(record.sowAgain, ids);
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
    sow_again: sowAgainOf(record, ground.ids),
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
