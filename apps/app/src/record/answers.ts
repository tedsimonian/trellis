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
 * Four kinds of answer, and three of them are facts about the garden.
 * `Done` says the work happened, so it carries the day it happened on and it
 * files a diary entry. `Declined` says it did not happen and will not, which is
 * `user_declined` in `data/enums/status_reason.yaml` and is the one answer only
 * the confirmation card can collect. `Not yet` is what a gardener says when they
 * went and looked at a plant and the thing they were asked about was not there.
 * `Not today` is the deferral that makes a one-at-a-time screen tolerable:
 * nothing has been decided, so there is nothing to file, and it is scoped to the
 * day it was given rather than to the task for ever.
 *
 * The difference between the second and the fourth is the difference between a
 * fact and a silence, and it is the whole reason the engine asks. A deferral
 * says nothing about what happened; a decline says the job is over.
 *
 * **`Not yet` is neither of those, which is why it is a fourth answer rather
 * than a reading of one of them.** It arrived with the surface that asks what a
 * plant looks like, on 20 August 2026, and it is the commonest honest answer to
 * "can you see shoots". A decline would close the record for good, and a seed
 * that has not come up is not a closed record: it will come up, and the question
 * has to be asked again. A deferral would file nothing, which throws away a
 * gardener saying they walked out and looked. So it settles the occurrence in
 * front of them, exactly as a decline does, and it means the opposite of one: it
 * says the plant is where the record already thinks it is. The engine raises the
 * question again on its own cadence, which is the crop's own stage band; see
 * `packages/task-engine/src/observe.ts`.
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

/**
 * Every answer a gardener can give one job.
 *
 * A list rather than a bare union, for the reason `FLOW_KINDS` in
 * `onboarding/steps.ts` is one: something outside this module has to be able to
 * walk them, and a second list written out where it walks is a second list to
 * keep in step. `analytics/events.ts` is that reader, and what it needs is the
 * closed set of words an answer can be, so that the measurement of whether the
 * day gets answered carries a word off this list and can carry nothing else.
 */
export const ANSWERS = ['done', 'declined', 'not-today', 'not-yet'] as const;

/** How the gardener answered one job. Every answer advances the stack. */
export type Answer = (typeof ANSWERS)[number];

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
  /**
   * The gardener said that was the last of it, on a harvest job.
   *
   * A field on the completion rather than a fifth answer, because it is not one:
   * the work happened, the diary files it, and the task reaches the database as
   * `user_completed` exactly as any other Done does. What it adds is a second
   * fact, about the plant rather than about the job, and the plant is where it is
   * read: `season/harvested.ts` is the only reader.
   *
   * Absent on every answer that is not one, which is almost all of them, and on
   * every answer written before this existed. Absent and false mean the same
   * thing and the reader takes either.
   */
  lastOfIt: z.boolean().optional(),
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

/**
 * The gardener looked, and what they were asked about was not there.
 *
 * It carries no `effectiveOn` for the reason a decline does not: nothing
 * happened on any day. What it carries is the day they looked, which is
 * `answeredOn`, and that is the whole fact: on this day, this plant had not got
 * there yet. It files no diary entry, because looking at a plant is not
 * something that happened in the garden.
 */
const notYetSchema = z.strictObject({
  answer: z.literal('not-yet'),
  taskId: z.string().min(1),
  answeredOn: z.string().regex(ISO_DATE),
  occurredAt: z.string().min(1),
});
export type NotYet = z.infer<typeof notYetSchema>;

const answerRecordSchema = z.discriminatedUnion('answer', [
  completionSchema,
  declineSchema,
  deferralSchema,
  notYetSchema,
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
  | Omit<Completion, 'occurredAt'>
  | Omit<Decline, 'occurredAt'>
  | Omit<Deferral, 'occurredAt'>
  | Omit<NotYet, 'occurredAt'>;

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
 * `Not yet` settles, and it is the one entry here worth arguing about. It closes
 * the occurrence and not the question: the gardener has answered the card in
 * front of them and it has to leave the day, and the engine raises the same
 * question again once the window it set has run out. Leaving it open instead
 * would put the same card back the next morning under somebody who had already
 * walked out and looked at the plant, which is the nagging the design system's
 * confirmation card is written against.
 *
 * Exhaustive over `Answer`, so a fifth answer fails to compile here rather than
 * quietly deciding it settles nothing.
 */
const SETTLES: Readonly<Record<Answer, boolean>> = {
  done: true,
  declined: true,
  'not-today': false,
  'not-yet': true,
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
  return settledWhere(log, (record) => record.answeredOn < date);
}

/**
 * Every job an answer has closed, whenever it was closed.
 *
 * The reading a rebuild takes, where `settledBefore` is the reading a day
 * takes. A rebuild asks which cards the gardener is still holding, and one they
 * answered this morning is as finished as one they answered last week; the day
 * asks which cards to draw, and that one has to stay on the day that answered
 * it. `replaySeason` reads this to keep an answered job out of its own open
 * set, which is the device's half of the scheduled pass's `status = 'released'`.
 *
 * @param log - The whole log.
 * @returns The identifiers of the jobs nothing is still asking about.
 */
export function settledTasks(log: AnswerLog): ReadonlySet<string> {
  return settledWhere(log, EVERY_ANSWER);
}

/** Every standing answer counts, which is what a rebuild asks for. */
const EVERY_ANSWER = (): boolean => true;

/** The settled jobs the caller's own reading keeps. */
function settledWhere(
  log: AnswerLog,
  keep: (record: AnswerRecord) => boolean,
): ReadonlySet<string> {
  const settled = new Set<string>();
  for (const record of latestByTask(log).values()) {
    if (SETTLES[record.answer] && keep(record)) settled.add(record.taskId);
  }
  return settled;
}

/**
 * The answers that apply to one day of the season.
 *
 * A completion, a decline and a not-yet apply whatever day they are looked at
 * from, because each of them settles what the gardener saw. A deferral applies
 * only on the day it was given, because putting a job off until tomorrow is not
 * putting it off for ever, and the design system is explicit that nothing is
 * silently re-queued.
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
  return standingAnswers(log).filter((record): record is Completion => record.answer === 'done');
}

/**
 * Every answer that still stands, in the order they were given.
 *
 * The log is append-only and a gardener can answer the same job twice, so the
 * last answer about a job is the one that is true and the ones before it are how
 * they got there. `completions` is this narrowed to one answer; `season/picking.ts`
 * needs three of the four, because a run of trips out with nothing to pick is
 * counted from declines and ended by completions.
 *
 * @param log - The whole log.
 * @returns The standing answers, oldest first.
 */
export function standingAnswers(log: AnswerLog): readonly AnswerRecord[] {
  const standing = latestByTask(log);
  return log.filter((record) => standing.get(record.taskId) === record);
}
