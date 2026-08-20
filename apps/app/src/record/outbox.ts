import {
  statusChangeVerdict,
  type StatusActor,
  type StatusReason,
  type TaskStatus,
} from '@trellis/domain';
import { z } from 'zod';

import type { AnswerLog, AnswerRecord } from './answers';

/**
 * What the app still owes the database, and what it has already sent.
 *
 * A garden is a place with no signal in it. The gardener answers standing over
 * the bed, and the answer has to be a fact on the device before it is a row
 * anywhere: the log is written first and this decides, later and separately,
 * what of it still has to travel.
 *
 * Two stores rather than one, and the split is the point. The log is what the
 * gardener said, and nothing may edit it. This is transport bookkeeping, which
 * is amended constantly, is worthless on its own, and is safe to lose: an outbox
 * thrown away sends everything again, and every send it repeats is refused as a
 * repeat rather than written twice. Putting a delivery flag on a log entry would
 * have made the append-only log a mutable one, for the sake of the least
 * important fact about it.
 *
 * Nothing here talks to Supabase. This module decides what to send and what an
 * answer came back meaning; `record/send.ts` is the half that makes the call.
 */

/** What has become of one answer's journey. */
const deliverySchema = z.union([
  /** The database has it. Nothing more is owed. */
  z.literal('sent'),
  /**
   * The database refused it, in words.
   *
   * Terminal, because a refusal is the lattice speaking and it will say the same
   * thing to the same answer for ever. The design system's ruled late card is
   * what says so to the gardener, above the control that offered the answer.
   */
  z.strictObject({ refused: z.string().min(1) }),
]);

export type Delivery = z.infer<typeof deliverySchema>;

const outboxSchema = z.record(z.string(), deliverySchema);

/** Every answer that has finished travelling, by the key below. */
export type Outbox = z.infer<typeof outboxSchema>;

/**
 * What identifies one answer in the outbox.
 *
 * The job and the instant we heard, because the log is append-only and a
 * gardener may answer one job twice: a decline and then a completion the next
 * morning are two answers about one job and only one of them has been sent.
 * `occurredAt` is stamped once per append and is never edited, so it is the one
 * field that tells them apart.
 *
 * @param record - The answer.
 * @returns Its key.
 */
export function deliveryKey(record: AnswerRecord): string {
  return `${record.taskId}:${record.occurredAt}`;
}

/**
 * The status change one answer asks the database to make, or null where it asks
 * for none.
 *
 * A deferral asks for none, and that is not an omission. Putting a job off until
 * tomorrow says nothing about what happened to it, and `task_status` has no
 * value for a silence: the day it was given is the only thing it is scoped to,
 * and the day is on the device.
 *
 * The other two are the pair `data/enums/status_actor.yaml` distinguishes. A
 * completion is the gardener saying the work happened. A decline is the gardener
 * saying it did not, which is `user_declined`, and the file calls it a fact
 * precisely because it is not `window_elapsed_no_response`.
 */
export interface Sendable {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly actor: StatusActor;
  readonly reason: StatusReason;
  /**
   * When the work happened, as an instant.
   *
   * A completion carries the gardener's own calendar date, so the instant is the
   * start of that day. `set_task_status` bounds it: not in the future, and not
   * before the task was created.
   */
  readonly effectiveAt: string;
}

/** The one actor a phone may ever claim to be. */
const ACTOR: StatusActor = 'user';

/**
 * The status change an answer asks for.
 *
 * `Not yet` sends nothing, for a different reason from a deferral. A deferral
 * has nothing to report at all; a not-yet reports something the task lattice has
 * no word for, because what it says is about the plant rather than about the
 * job: the plant is still where the record already thinks it is. There is
 * nothing to write, since the row that would hold it already holds it, and the
 * one answer that does change a plant is the Yes, which travels as a stage
 * advance through `garden/edits.ts` rather than as a status.
 *
 * @param record - One answer from the log.
 * @returns What to send, or null when the answer stays on the device.
 */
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
    // The start of the gardener's own day, because the date is what they told us
    // and an instant inside it would be inventing an hour they never gave.
    effectiveAt: `${record.effectiveOn}T00:00:00.000Z`,
  };
}

/**
 * Everything still owed, oldest first.
 *
 * In the order the gardener gave the answers, which matters: two answers about
 * one job have to reach the lattice in the order they were given or the second
 * would be judged against a status the first had not written yet.
 *
 * @param log - The whole answer log.
 * @param outbox - What has already finished travelling.
 * @returns The answers with a status change still to make.
 */
export function stillOwed(log: AnswerLog, outbox: Outbox): readonly AnswerRecord[] {
  return log.filter(
    (record) => sendableOf(record) !== null && outbox[deliveryKey(record)] === undefined,
  );
}

/**
 * Whether the database will take this answer, decided here before it is asked.
 *
 * The same lattice `trellis_status_change` holds in SQL and `statusChangeVerdict`
 * holds in TypeScript, run against what the device believes. It is not a
 * substitute for the database's own check and it is not allowed to be: the
 * database is the authority and this is the phone predicting the answer, which
 * is what lets an outbox with nothing sendable left in it stop trying rather
 * than burning a request to be told so.
 *
 * A repeat is not a failure. A phone that was in a garden with no signal retries
 * what it could not send, and the retry of a completion that already landed has
 * to leave the outbox rather than sit in it for ever.
 *
 * @param from - The status the device believes the task is at.
 * @param sendable - What the answer asks for.
 * @returns The delivery to record without asking, or null to go ahead and ask.
 */
export function settledWithoutAsking(from: TaskStatus, sendable: Sendable): Delivery | null {
  const verdict = statusChangeVerdict(from, sendable.status, sendable.actor);
  if (verdict === 'change') return null;
  if (verdict === 'repeat') return 'sent';
  return { refused: `this job is already ${from}` };
}

/** The outbox with one more answer's journey finished. */
export function withDelivery(outbox: Outbox, key: string, delivery: Delivery): Outbox {
  return { ...outbox, [key]: delivery };
}

/**
 * A stored outbox, or an empty one when there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired, exactly as the log's own
 * reader does, and here it costs even less: an empty outbox means everything is
 * sent again, and the lattice answers a repeat as a repeat.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The outbox.
 */
export function outboxFrom(stored: string | null): Outbox {
  if (stored === null) return {};
  try {
    return outboxSchema.parse(JSON.parse(stored));
  } catch {
    return {};
  }
}

/**
 * Every refusal the gardener has not been told about, in the order they happened.
 *
 * A refusal is the one delivery state a person has to see: the answer they gave
 * is not the answer the record holds, and no amount of retrying will change
 * that. Everything else about this module is bookkeeping nobody should ever
 * read.
 *
 * @param log - The whole answer log.
 * @param outbox - What has finished travelling.
 * @returns One refusal per answer, with the answer it belongs to.
 */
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
