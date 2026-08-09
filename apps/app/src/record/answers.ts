import { z } from 'zod';

/**
 * What the gardener has told the app, appended and never edited.
 *
 * One event per answer, and the task itself is never touched. That is the shape
 * `task_status_events` already has in `supabase/migrations/0005`, down to the
 * two times it keeps: the day the work happened, which everything downstream
 * reads, and the instant we heard about it, which only the audit trail keeps.
 * The gap between the two is the app's business and is never shown to anybody.
 *
 * Two kinds of answer, and only one of them is a fact about the garden.
 * `Done` says the work happened, so it carries the day it happened on and it
 * files a diary entry. `Not today` is the deferral that makes a one-at-a-time
 * screen tolerable: nothing happened, so there is nothing to file, and it is
 * scoped to the day it was given rather than to the task for ever.
 *
 * The store is the device, one key for the whole log rather than one per day,
 * because the diary reads across days and a day-keyed store cannot answer it.
 * There is no write path to the database yet: the signed-in role holds no write
 * privilege on any table and the task rows these events would point at do not
 * exist. When they do, this becomes the single-table outbox the build plan
 * commits to, and what is stored here is what it sends.
 *
 * This module holds only the parts that are pure, so they can be tested without
 * a device. `record/provider` is the storage and the hook.
 */

/** How the gardener answered one job. Both answers advance the stack. */
export type Answer = 'done' | 'not-today';

/** A calendar date, which is the only form the day the work happened is kept in. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * Which of the three targets a completion came from.
 *
 * Recorded because the design system's late-completion scenario names it as one
 * of the fields the event carries, and because how often the picker is reached
 * is the only measure of whether asking was worth it. Nothing branches on it.
 */
const completionSourceSchema = z.enum(['just-now', 'yesterday', 'picker']);
export type CompletionSource = z.infer<typeof completionSourceSchema>;

/**
 * The gardener said the work happened, and when.
 *
 * `effectiveOn` is a calendar date rather than an instant with an offset. The
 * scenario's requirement is that Wednesday means the gardener's own Wednesday,
 * and a bare date is the one form that cannot drift into another day when it is
 * read somewhere else.
 */
const completionSchema = z.strictObject({
  answer: z.literal('done'),
  taskId: z.string().min(1),
  effectiveOn: z.string().regex(ISO_DATE),
  answeredOn: z.string().regex(ISO_DATE),
  occurredAt: z.string().min(1),
  source: completionSourceSchema,
});
export type Completion = z.infer<typeof completionSchema>;

/** The gardener put the job off. A deferral, scoped to the day it was given. */
const deferralSchema = z.strictObject({
  answer: z.literal('not-today'),
  taskId: z.string().min(1),
  answeredOn: z.string().regex(ISO_DATE),
  occurredAt: z.string().min(1),
});
export type Deferral = z.infer<typeof deferralSchema>;

const answerRecordSchema = z.discriminatedUnion('answer', [completionSchema, deferralSchema]);

/** One answer, as it is stored. */
export type AnswerRecord = z.infer<typeof answerRecordSchema>;

/**
 * An answer as a screen states it, before the store stamps when it heard.
 *
 * The instant a tap happened is a property of the store rather than of the
 * screen: it is when we heard, not when the work was done, and keeping it out of
 * the screen is what leaves the app with one wall-clock read at the edge and one
 * more inside the thing that writes the log.
 */
export type AnswerDraft = Omit<Completion, 'occurredAt'> | Omit<Deferral, 'occurredAt'>;

/**
 * The answer with the moment we heard about it on it.
 *
 * @param draft - What the screen said.
 * @param occurredAt - The instant, read at the edge.
 * @returns The record as it is stored.
 */
export function stamp(draft: AnswerDraft, occurredAt: Date): AnswerRecord {
  return { ...draft, occurredAt: occurredAt.toISOString() };
}

/** The whole log, oldest first. */
export type AnswerLog = readonly AnswerRecord[];

const answerLogSchema = z.array(answerRecordSchema);

/**
 * Where the log is kept.
 *
 * A stored shape that changes gets a new version rather than a migration, in the
 * same way the unit settings do. Version 2 is the append-only log; version 1 was
 * a map of answers keyed by day, which could not say when the work happened and
 * so could not fill a diary.
 */
export const ANSWER_LOG_KEY = 'trellis.answers.v2';

/**
 * A stored log, or nothing when there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired. It can only come from a
 * hand-edited store or a shape this version no longer speaks, and an empty log
 * is always a safe answer: the worst it costs is that a job the gardener already
 * dealt with is offered again.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The log.
 */
export function answersFrom(stored: string | null): AnswerLog {
  if (stored === null) return [];
  try {
    return answerLogSchema.parse(JSON.parse(stored));
  } catch {
    return [];
  }
}

/**
 * The log with one more answer on the end.
 *
 * Appended, never merged. An answer that replaces an earlier one for the same
 * job is a second event and the readers below take the last, which is what an
 * append-only log means and what the database will enforce for real.
 *
 * @param log - What has been answered so far.
 * @param record - The answer just given.
 * @returns A new log.
 */
export function withAnswer(log: AnswerLog, record: AnswerRecord): AnswerLog {
  return [...log, record];
}

/** The last answer given for each job, which is the one that stands. */
function latestByTask(log: AnswerLog): ReadonlyMap<string, AnswerRecord> {
  const latest = new Map<string, AnswerRecord>();
  for (const record of log) latest.set(record.taskId, record);
  return latest;
}

/** What the gardener has answered on one day, keyed by task identifier. */
export type Answers = Readonly<Record<string, Answer>>;

/**
 * The answers that apply to one day of the season.
 *
 * A completion applies whatever day it is looked at from, because the work is
 * done. A deferral applies only on the day it was given, because putting a job
 * off until tomorrow is not putting it off for ever, and the design system is
 * explicit that nothing is silently re-queued.
 *
 * @param log - The whole log.
 * @param date - The day being shown, in `YYYY-MM-DD` form.
 * @returns The answers that day's stack should read.
 */
export function answersOn(log: AnswerLog, date: string): Answers {
  const answers: Record<string, Answer> = {};
  for (const record of latestByTask(log).values()) {
    if (record.answer === 'done' || record.answeredOn === date) {
      answers[record.taskId] = record.answer;
    }
  }
  return answers;
}

/**
 * Everything the gardener said they did, which is what the diary is written
 * from.
 *
 * @param log - The whole log.
 * @returns The completions, in the order they were recorded.
 */
export function completions(log: AnswerLog): readonly Completion[] {
  const standing = latestByTask(log);
  return log.filter(
    (record): record is Completion =>
      record.answer === 'done' && standing.get(record.taskId) === record,
  );
}
