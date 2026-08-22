import { supabase } from '../supabase';

import type { PostStatus, SendOutcome } from './send';

/**
 * The one call the outbox makes, against the real database.
 *
 * `set_task_status` is a `SECURITY DEFINER` function that re-checks ownership by
 * hand, because the signed-in role holds no write privilege on `tasks` at all.
 * The phone therefore does not update a row; it asks, and the function decides.
 *
 * Its boolean return is what makes a retry safe. `true` means the status moved,
 * `false` means the task was already at that status and nothing was written, and
 * the second is not a failure: a phone that was in a garden with no signal
 * retries what it could not send, and a retry that landed the first time has to
 * leave the outbox rather than sit in it for ever.
 *
 * Anything else is an exception in Postgres, which arrives here as an error. Two
 * kinds, and the outbox treats them oppositely, so telling them apart is this
 * module's whole remaining job.
 */

/**
 * Postgres error codes that mean the database heard the request and said no.
 *
 * `P0001` is `RAISE EXCEPTION` with no code of its own, which is every refusal
 * `set_task_status` writes by hand: a transition the lattice forbids, a task
 * that is not the caller's, an effective time outside its bounds. `23514` is a
 * check constraint and `23503` a foreign key, which is a task the database has
 * never heard of. All three are terminal, because asking again gets the same
 * answer, and the design system's ruled late card is what says so.
 *
 * Everything else, and every error with no code at all, is the network or the
 * server, and the answer stays owed.
 */
const REFUSAL_CODES: ReadonlySet<string> = new Set(['P0001', '23514', '23503']);

/**
 * What the outbox says to the database.
 *
 * The parameter names are the function's own, so the call is checked by
 * Postgres rather than by argument order. `p_detail` is null: the free-text
 * sentence beside the reason is for an engine or a curator explaining itself,
 * and a gardener tapping "I did it" has said everything there is.
 *
 * @param sendable - The status change one answer asks for.
 * @returns What became of it.
 */
export const postStatus: PostStatus = async (sendable): Promise<SendOutcome> => {
  const response = await supabase.rpc('set_task_status', {
    p_task: sendable.taskId,
    p_status: sendable.status,
    p_actor: sendable.actor,
    p_reason: sendable.reason,
    p_detail: null,
    p_effective: sendable.effectiveAt,
  });

  if (response.error !== null) {
    return REFUSAL_CODES.has(response.error.code)
      ? { kind: 'refused', reason: response.error.message }
      : { kind: 'unreachable' };
  }

  // The function returns a boolean and nothing else, but the client carries no
  // generated database types yet, so what it hands back is untyped. Read it as
  // unknown and compare, rather than declaring a shape nothing checks. Slice 5
  // generates the types and this becomes an ordinary boolean.
  const moved: unknown = response.data;
  return moved === true ? { kind: 'written' } : { kind: 'repeat' };
};
