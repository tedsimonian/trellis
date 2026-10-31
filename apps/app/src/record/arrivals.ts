import { z } from 'zod';

import {
  answerKey,
  answerRecordFrom,
  sowAgainSchema,
  type AnswerRecord,
} from '../model/answer-log';
import { cardFrom, type AnsweredCards } from '../model/answered-cards';
import type { WireCandidate } from '../generated/seeded-season';
import { mappedCard, mappedSowAgain, mappedTaskId, type IdMap } from './account-ids';
import type { Outbox } from './outbox';

const heldAnswerSchema = z.object({
  task_key: z.string().min(1),
  occurred_at: z.string().min(1),
  answer: z.string().min(1),
  answered_on: z.string().min(1),
  effective_on: z.string().nullable(),
  source: z.string().nullable(),
  last_of_it: z.boolean().nullable(),
  every_day: z.boolean().nullable(),
  card: z.unknown(),
  sow_again: sowAgainSchema.nullable(),
});

type HeldAnswer = z.infer<typeof heldAnswerSchema>;

export interface Arrivals {
  readonly answers: readonly AnswerRecord[];
  readonly cards: AnsweredCards;
  readonly sent: Outbox;
}

// Postgres hands a `timestamptz` back as `+00:00` where the phone stamped `Z`, and the two have to
// meet as one key. https://www.postgresql.org/docs/current/datatype-datetime.html
function sameInstant(said: string): string | null {
  const instant = new Date(said);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

function doneFieldsOf(held: HeldAnswer): object {
  return {
    effectiveOn: held.effective_on,
    source: held.source,
    ...(held.last_of_it === null ? {} : { lastOfIt: held.last_of_it }),
    ...(held.every_day === null ? {} : { everyDay: held.every_day }),
  };
}

function answerFieldsOf(held: HeldAnswer, ids: IdMap): object {
  if (held.answer === 'done') return doneFieldsOf(held);
  if (held.sow_again === null) return {};
  return { sowAgain: mappedSowAgain(held.sow_again, ids) };
}

function recordOf(held: HeldAnswer, ids: IdMap): AnswerRecord | null {
  const occurredAt = sameInstant(held.occurred_at);
  if (occurredAt === null) return null;
  return answerRecordFrom({
    answer: held.answer,
    taskId: mappedTaskId(held.task_key, ids),
    answeredOn: held.answered_on,
    occurredAt,
    ...answerFieldsOf(held, ids),
  });
}

interface Arrival {
  readonly record: AnswerRecord;
  readonly card: WireCandidate | null;
}

function keptCard(
  record: AnswerRecord,
  said: unknown,
  ids: IdMap,
  planned: (taskId: string) => boolean,
): WireCandidate | null {
  if (record.answer !== 'done' || planned(record.taskId)) return null;
  const card = cardFrom(said);
  return card === null ? null : mappedCard(card, ids);
}

function arrivalOf(row: unknown, ids: IdMap, planned: (taskId: string) => boolean): Arrival | null {
  const held = heldAnswerSchema.safeParse(row);
  if (!held.success) return null;
  const record = recordOf(held.data, ids);
  if (record === null) return null;
  return { record, card: keptCard(record, held.data.card, ids, planned) };
}

export function arrivalsFrom(
  rows: readonly unknown[],
  ids: IdMap,
  planned: (taskId: string) => boolean,
): Arrivals {
  const arrived = rows
    .map((row) => arrivalOf(row, ids, planned))
    .filter((arrival): arrival is Arrival => arrival !== null);
  return {
    answers: arrived.map((arrival) => arrival.record),
    cards: Object.fromEntries(
      arrived.flatMap((arrival) =>
        arrival.card === null ? [] : [[arrival.record.taskId, arrival.card]],
      ),
    ),
    sent: Object.fromEntries(arrived.map((arrival) => [answerKey(arrival.record), 'sent'])),
  };
}
