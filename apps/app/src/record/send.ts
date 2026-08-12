import type { TaskStatus } from '@trellis/domain';

import type { AnswerLog } from './answers';
import {
  deliveryKey,
  sendableOf,
  settledWithoutAsking,
  stillOwed,
  withDelivery,
  type Delivery,
  type Outbox,
  type Sendable,
} from './outbox';

/**
 * Draining the outbox, with the call to the database passed in.
 *
 * The same split `profile.ts` and `sign-out.ts` keep, and for the same reason:
 * the rule is what is worth testing and the Supabase call is what makes it
 * untestable. `postStatus` below is the whole of the boundary, and a test passes
 * a function that answers whatever it wants to prove.
 *
 * Nothing here throws. A network that is not there is the ordinary case in a
 * garden, and an answer that could not be sent has to stay owed rather than
 * become an error somebody has to catch.
 */

/**
 * What the database said about one answer.
 *
 * Three outcomes and they are not degrees of one thing. `written` and `repeat`
 * both mean the record now holds the answer, which is why the outbox treats them
 * alike: `set_task_status` returns false for a repeat precisely so that a retry
 * from a phone that had been out of signal is not a failure. `refused` is the
 * lattice saying no, and `unreachable` is the network, which is why only one of
 * the two leaves the outbox.
 */
export type SendOutcome =
  | { readonly kind: 'written' }
  | { readonly kind: 'repeat' }
  | { readonly kind: 'refused'; readonly reason: string }
  | { readonly kind: 'unreachable' };

/** The one call this module makes, supplied by the caller. */
export type PostStatus = (sendable: Sendable) => Promise<SendOutcome>;

/** What one drain did, so the caller can store the result and say what happened. */
export interface DrainResult {
  /** The outbox as it stands afterwards. */
  readonly outbox: Outbox;
  /** True when something was still owed at the end, so a later drain has work. */
  readonly owing: boolean;
}

/**
 * Sends everything still owed, in the order the gardener answered.
 *
 * One at a time and not in parallel, because two answers about one job have to
 * reach the lattice in the order they were given: a completion sent beside a
 * decline would be judged against whichever landed first, and the gardener's
 * later word is the one that stands.
 *
 * It stops at the first unreachable send. The network is not there, the rest
 * would fail the same way, and every attempt costs the phone a request it could
 * have kept.
 *
 * @param log - Everything the gardener has answered.
 * @param outbox - What has already finished travelling.
 * @param statusOf - What the device believes each job's status is.
 * @param postStatus - The call that reaches the database.
 * @returns The outbox afterwards, and whether anything is still owed.
 */
export async function drain(
  log: AnswerLog,
  outbox: Outbox,
  statusOf: (taskId: string) => TaskStatus | null,
  postStatus: PostStatus,
): Promise<DrainResult> {
  let current = outbox;
  const owed = stillOwed(log, outbox);

  for (const record of owed) {
    const sendable = sendableOf(record);
    if (sendable === null) continue;

    const delivery = await deliveryFor(record.taskId, sendable, statusOf, postStatus);
    if (delivery === null) return { outbox: current, owing: true };
    current = withDelivery(current, deliveryKey(record), delivery);
  }

  return { outbox: current, owing: stillOwed(log, current).length > 0 };
}

/**
 * What became of one answer, or null when the network was not there.
 *
 * The device's own reading of the lattice runs first, and it is an optimisation
 * with a rule inside it rather than a rule of its own: a job the device already
 * knows is completed does not need a request to be told the send is a repeat.
 * A job the device has never heard of is sent anyway, because the database is
 * the authority and a season the phone has not caught up with is not a reason to
 * throw an answer away.
 */
async function deliveryFor(
  taskId: string,
  sendable: Sendable,
  statusOf: (taskId: string) => TaskStatus | null,
  postStatus: PostStatus,
): Promise<Delivery | null> {
  const believed = statusOf(taskId);
  if (believed !== null) {
    const settled = settledWithoutAsking(believed, sendable);
    if (settled !== null) return settled;
  }

  const outcome = await postStatus(sendable);
  if (outcome.kind === 'unreachable') return null;
  return outcome.kind === 'refused' ? { refused: outcome.reason } : 'sent';
}
