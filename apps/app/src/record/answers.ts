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
 * Three kinds of answer, and two of them are facts about the garden.
 * `Done` says the work happened, so it carries the day it happened on and it
 * files a diary entry. `Declined` says it did not happen and will not, which is
 * `user_declined` in `data/enums/status_reason.yaml` and is the one answer only
 * the confirmation card can collect. `Not today` is the deferral that makes a
 * one-at-a-time screen tolerable: nothing has been decided, so there is nothing
 * to file, and it is scoped to the day it was given rather than to the task for
 * ever.
 *
 * The difference between the second and the third is the difference between a
 * fact and a silence, and it is the whole reason the engine asks. A deferral
 * says nothing about what happened; a decline says the job is over.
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

/** How the gardener answered one job. Every answer advances the stack. */
export type Answer = 'done' | 'declined' | 'not-today';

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

/**
 * The gardener said the work did not happen and will not.
 *
 * It carries no `effectiveOn`, because nothing happened on any day. What it
 * settles is that the record is closed rather than open, which is the difference
 * between a fact the gardener stated and an assumption the engine made.
 */
const declineSchema = z.strictObject({
  answer: z.literal('declined'),
  taskId: z.string().min(1),
  answeredOn: z.string().regex(ISO_DATE),
  occurredAt: z.string().min(1),
});
export type Decline = z.infer<typeof declineSchema>;

/** The gardener put the job off. A deferral, scoped to the day it was given. */
const deferralSchema = z.strictObject({
  answer: z.literal('not-today'),
  taskId: z.string().min(1),
  answeredOn: z.string().regex(ISO_DATE),
  occurredAt: z.string().min(1),
});
export type Deferral = z.infer<typeof deferralSchema>;

const answerRecordSchema = z.discriminatedUnion('answer', [
  completionSchema,
  declineSchema,
  deferralSchema,
]);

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
export type AnswerDraft =
  Omit<Completion, 'occurredAt'> | Omit<Decline, 'occurredAt'> | Omit<Deferral, 'occurredAt'>;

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
 * Which of the three answers settles a job for good.
 *
 * A completion and a decline each say what happened, so the job has nothing left
 * to ask about. A deferral says only that nothing has happened yet, which is why
 * it is false here: a deferred job is exactly the job the carry-forward exists
 * for, and it must come back the next morning and ask again.
 *
 * Exhaustive over `Answer`, so a fourth answer fails to compile here rather than
 * quietly deciding it settles nothing.
 */
const SETTLES: Readonly<Record<Answer, boolean>> = {
  done: true,
  declined: true,
  'not-today': false,
};

/**
 * The jobs an answer has already closed before a day.
 *
 * A job whose window runs for a fortnight is handed to every day that window
 * covers, so that an unanswered one keeps asking for as long as it can still be
 * done. Once it has been answered there is nothing left to ask, and a day that
 * kept holding it would count it into its own progress, its own position and its
 * own done count on mornings that had no work on them at all.
 *
 * Strictly before the day, because the day an answer was given is the day whose
 * progress row, position and done count are built from it. Dropping the job from
 * that day as well would take the card off the screen under the gardener's own
 * finger and un-count the thing they had just finished.
 *
 * Read against the standing answer rather than against every event, which is the
 * same reading `answersOn` takes: an answer that replaces an earlier one is a
 * later event, and the later one is the one that stands.
 *
 * @param log - The whole log.
 * @param date - The day being built, in `YYYY-MM-DD` form.
 * @returns The identifiers of the jobs that day no longer has to ask about.
 */
export function settledBefore(log: AnswerLog, date: string): ReadonlySet<string> {
  const settled = new Set<string>();
  for (const record of latestByTask(log).values()) {
    if (SETTLES[record.answer] && record.answeredOn < date) settled.add(record.taskId);
  }
  return settled;
}

/**
 * The answers that apply to one day of the season.
 *
 * A completion and a decline apply whatever day they are looked at from, because
 * each of them settles what happened. A deferral applies only on the day it was
 * given, because putting a job off until tomorrow is not putting it off for
 * ever, and the design system is explicit that nothing is silently re-queued.
 *
 * @param log - The whole log.
 * @param date - The day being shown, in `YYYY-MM-DD` form.
 * @returns The answers that day's stack should read.
 */
export function answersOn(log: AnswerLog, date: string): Answers {
  const answers: Record<string, Answer> = {};
  for (const record of latestByTask(log).values()) {
    if (record.answer !== 'not-today' || record.answeredOn === date) {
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
