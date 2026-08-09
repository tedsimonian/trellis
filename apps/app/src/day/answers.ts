import { z } from 'zod';

import type { Answer, Answers } from './state';

/**
 * What the gardener has answered today, and where it is kept.
 *
 * Both answers advance the stack and neither deletes anything. `Done` is the
 * gardener saying the job is finished; `Not today` is the deferral that makes a
 * one-at-a-time screen tolerable, and the design system is explicit that it
 * never silently re-queues anything.
 *
 * The store is the device, keyed by day. There is no write path to the database
 * yet: the signed-in role holds no write privilege on any table, and the task
 * rows the answers would point at do not exist. When they do, this becomes the
 * single-table outbox the build plan already commits to, and the shape stored
 * here is the shape it will send.
 *
 * This module holds only the parts that are pure, so they can be tested without
 * a device. `use-day` is the storage and the hook.
 */

/**
 * The storage key for one day's answers.
 *
 * Keyed by day because that is the unit the screen works in: the stack is built
 * for a day and answered within it. A stored shape that changes gets a new
 * version rather than a migration, in the same way the unit settings do.
 *
 * @param date - The day, in `YYYY-MM-DD` form.
 * @returns The key.
 */
export function answersKey(date: string): string {
  return `trellis.day-answers.v1.${date}`;
}

/** What a stored answer set has to look like to be believed. */
const answersSchema = z.record(z.string(), z.enum(['done', 'not-today']));

/**
 * A stored answer set, or nothing when there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired. It can only come from a
 * hand-edited store or a shape this version no longer speaks, and an empty day
 * is always a safe answer: the worst it costs is that a job the gardener already
 * dealt with is offered again.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The answers.
 */
export function answersFrom(stored: string | null): Answers {
  if (stored === null) return {};
  try {
    return answersSchema.parse(JSON.parse(stored));
  } catch {
    return {};
  }
}

/**
 * The answer set with one more answer in it.
 *
 * @param answers - What has been answered so far.
 * @param taskId - The job being answered.
 * @param answer - How it was answered.
 * @returns A new answer set.
 */
export function withAnswer(answers: Answers, taskId: string, answer: Answer): Answers {
  return { ...answers, [taskId]: answer };
}
