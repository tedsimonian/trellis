import { z } from 'zod';

import {
  answerKey,
  answerRecordFrom,
  sowAgainSchema,
  type AnswerRecord,
} from '../model/answer-log';
import { cardFrom, type AnsweredCards } from '../model/answered-cards';
import type { WireCandidate } from '../model/wire-season';
import { mappedCard, mappedSowAgain, mappedTaskId, type AccountIdMap } from './account-ids';
import type { Outbox } from './outbox';

const answerRowSchema = z.object({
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

type AnswerRow = z.infer<typeof answerRowSchema>;

export interface Arrivals {
  readonly answers: readonly AnswerRecord[];
  readonly cards: AnsweredCards;
  readonly sent: Outbox;
}

/**
 * Writes a stamp as one ISO instant, or returns null for one that is not a date, because Postgres
 * hands a `timestamptz` back as `+00:00` where the phone stamped `Z`, and the two must meet as one key.
 */
function sameInstant(said: string): string | null {
  const instant = new Date(said);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

function doneFieldsOf(row: AnswerRow): object {
  return {
    effectiveOn: row.effective_on,
    source: row.source,
    ...(row.last_of_it === null ? {} : { lastOfIt: row.last_of_it }),
    ...(row.every_day === null ? {} : { everyDay: row.every_day }),
  };
}

function answerFieldsOf(row: AnswerRow, ids: AccountIdMap): object {
  if (row.answer === 'done') return doneFieldsOf(row);
  if (row.sow_again === null) return {};
  return { sowAgain: mappedSowAgain(row.sow_again, ids) };
}

function recordOf(row: AnswerRow, ids: AccountIdMap): AnswerRecord | null {
  const occurredAt = sameInstant(row.occurred_at);
  if (occurredAt === null) return null;
  return answerRecordFrom({
    answer: row.answer,
    taskId: mappedTaskId(row.task_key, ids),
    answeredOn: row.answered_on,
    occurredAt,
    ...answerFieldsOf(row, ids),
  });
}

interface Arrival {
  readonly record: AnswerRecord;
  readonly card: WireCandidate | null;
}

function keptCard(record: AnswerRecord, said: unknown, ids: AccountIdMap): WireCandidate | null {
  if (record.answer !== 'done') return null;
  const card = cardFrom(said);
  return card === null ? null : mappedCard(card, ids);
}

function arrivalOf(row: unknown, ids: AccountIdMap): Arrival | null {
  const parsed = answerRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const record = recordOf(parsed.data, ids);
  if (record === null) return null;
  return { record, card: keptCard(record, parsed.data.card, ids) };
}

export function arrivalsFrom(rows: readonly unknown[], ids: AccountIdMap): Arrivals {
  const arrived = rows
    .map((row) => arrivalOf(row, ids))
    .filter((arrival): arrival is Arrival => arrival !== null)
    .sort((left, right) => left.record.occurredAt.localeCompare(right.record.occurredAt));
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
