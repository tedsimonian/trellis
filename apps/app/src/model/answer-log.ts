import { calendarDaySchema, type CalendarDay } from '@trellis/domain';
import { z } from 'zod';

import type { Answer } from './job-answer';

const completionSourceSchema = z.enum(['just-now', 'yesterday', 'picker']);
export type CompletionSource = z.infer<typeof completionSourceSchema>;

const completionSchema = z.strictObject({
  answer: z.literal('done'),
  taskId: z.string().min(1),
  effectiveOn: calendarDaySchema,
  answeredOn: calendarDaySchema,
  occurredAt: z.string().min(1),
  source: completionSourceSchema,
  lastOfIt: z.boolean().optional(),
  everyDay: z.boolean().optional(),
  covered: z.boolean().optional(),
});
export type Completion = z.infer<typeof completionSchema>;

const declineSchema = z.strictObject({
  answer: z.literal('declined'),
  taskId: z.string().min(1),
  answeredOn: calendarDaySchema,
  occurredAt: z.string().min(1),
});
export type Decline = z.infer<typeof declineSchema>;

const deferralSchema = z.strictObject({
  answer: z.literal('not-today'),
  taskId: z.string().min(1),
  answeredOn: calendarDaySchema,
  occurredAt: z.string().min(1),
});
export type Deferral = z.infer<typeof deferralSchema>;

export const sowAgainSchema = z.strictObject({
  spaceId: z.string().min(1),
  plantingId: z.string().min(1),
});
export type SowAgain = z.infer<typeof sowAgainSchema>;

const notYetSchema = z.strictObject({
  answer: z.literal('not-yet'),
  taskId: z.string().min(1),
  answeredOn: calendarDaySchema,
  occurredAt: z.string().min(1),
  sowAgain: sowAgainSchema.optional(),
});
export type NotYet = z.infer<typeof notYetSchema>;

const answerRecordSchema = z.discriminatedUnion('answer', [
  completionSchema,
  declineSchema,
  deferralSchema,
  notYetSchema,
]);

export type AnswerRecord = z.infer<typeof answerRecordSchema>;

export type AnswerDraft =
  | Omit<Completion, 'occurredAt'>
  | Omit<Decline, 'occurredAt'>
  | Omit<Deferral, 'occurredAt'>
  | Omit<NotYet, 'occurredAt'>;

export function stamp(draft: AnswerDraft, occurredAt: Date): AnswerRecord {
  return { ...draft, occurredAt: occurredAt.toISOString() };
}

export type AnswerLog = readonly AnswerRecord[];

const answerLogSchema = z.array(answerRecordSchema);

export function answersFrom(stored: string | null): AnswerLog {
  if (stored === null) return [];
  try {
    return answerLogSchema.parse(JSON.parse(stored));
  } catch {
    return [];
  }
}

export function withAnswerLogged(log: AnswerLog, record: AnswerRecord): AnswerLog {
  return [...log, record];
}

export function answerRecordFrom(said: unknown): AnswerRecord | null {
  const parsed = answerRecordSchema.safeParse(said);
  return parsed.success ? parsed.data : null;
}

export function answerKey(record: AnswerRecord): string {
  return `${record.taskId}:${record.occurredAt}`;
}

export function withAnswersArrived(log: AnswerLog, arrived: readonly AnswerRecord[]): AnswerLog {
  const logged = new Set(log.map(answerKey));
  const fresh = arrived.filter((record) => !logged.has(answerKey(record)));
  if (fresh.length === 0) return log;
  return [...log, ...fresh].sort((left, right) => left.occurredAt.localeCompare(right.occurredAt));
}

function latestByTask(log: AnswerLog): ReadonlyMap<string, AnswerRecord> {
  const latest = new Map<string, AnswerRecord>();
  for (const record of log) latest.set(record.taskId, record);
  return latest;
}

export type Answers = Readonly<Record<string, Answer>>;

const COUNTS_AS_ANSWERED: Readonly<Record<Answer, boolean>> = {
  done: true,
  declined: true,
  'not-today': false,
  'not-yet': true,
};

export function countsAsAnswered(answer: Answer): boolean {
  return COUNTS_AS_ANSWERED[answer];
}

export function answeredTaskIdsBefore(log: AnswerLog, date: CalendarDay): ReadonlySet<string> {
  return answeredTaskIdsWhere(log, (record) => record.answeredOn < date);
}

export function answeredTaskIds(log: AnswerLog): ReadonlySet<string> {
  return answeredTaskIdsWhere(log, EVERY_ANSWER);
}

const EVERY_ANSWER = (): boolean => true;

function answeredTaskIdsWhere(
  log: AnswerLog,
  keep: (record: AnswerRecord) => boolean,
): ReadonlySet<string> {
  const answered = new Set<string>();
  for (const record of latestByTask(log).values()) {
    if (COUNTS_AS_ANSWERED[record.answer] && keep(record)) answered.add(record.taskId);
  }
  return answered;
}

export function answersOn(log: AnswerLog, date: CalendarDay): Answers {
  const answers: Record<string, Answer> = {};
  for (const record of latestByTask(log).values()) {
    if (record.answer !== 'not-today' || record.answeredOn === date) {
      answers[record.taskId] = record.answer;
    }
  }
  return answers;
}

export interface ChangedAnswer {
  readonly was: Completion;
  readonly now: AnswerRecord;
}

/**
 * Finds each Done that a later answer to the same card changed. A settled card offers no other
 * answer than a change, so any answer after a Done is one.
 */
export function changedAnswers(log: AnswerLog): readonly ChangedAnswer[] {
  const changed: ChangedAnswer[] = [];
  const latest = new Map<string, AnswerRecord>();
  for (const record of log) {
    const was = latest.get(record.taskId);
    const changes = record.answer === 'not-today' || record.answer === 'declined';
    if (was?.answer === 'done' && changes) changed.push({ was, now: record });
    latest.set(record.taskId, record);
  }
  return changed;
}

export function completions(log: AnswerLog): readonly Completion[] {
  return standingAnswers(log).filter((record): record is Completion => record.answer === 'done');
}

export function standingAnswers(log: AnswerLog): readonly AnswerRecord[] {
  const standing = latestByTask(log);
  return log.filter((record) => standing.get(record.taskId) === record);
}
