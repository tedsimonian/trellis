import type { StatusActor, TaskStatus } from './generated/enums.js';

/**
 * The status lattice: which status change is a change, which is a repeat, and
 * which is refused outright.
 *
 * A task's status is the one mutable thing about it, and two things write it
 * from different places: the gardener, through the phone, and the engine,
 * through the daily pass. Those two can disagree, and the vision says which one
 * wins outright: the user's input is always the source of truth. So the lattice
 * is not a formality. It is the rule that decides what happens when a phone
 * that was in a garden with no signal reconnects and files a completion for a
 * job the engine gave up on this morning.
 *
 * The rule is written twice, here and as `trellis_status_change` in
 * `supabase/migrations/0015`, for the reason `taskWindowState` is: the phone
 * has to decide what it holds locally without a round trip, and the database
 * has to be the thing that actually enforces it. An agreement test in
 * `packages/db` runs the two against every combination, so they cannot drift.
 */

/**
 * What a requested status change amounts to.
 *
 * Three answers rather than a boolean, because a repeat and a refusal are not
 * the same thing and the outbox has to tell them apart. A repeat is what a
 * retried send looks like once the first one landed, and treating it as a
 * failure would leave an answer in the outbox for ever; a refusal is a real
 * conflict and the caller has to hear about it.
 */
export type StatusChangeVerdict =
  /** The change happens: the status moves and an event is appended. */
  | 'change'
  /** The task is already there. Nothing is written and nothing has gone wrong. */
  | 'repeat'
  /** The change is not allowed. The caller hears about it. */
  | 'refused';

/** The three statuses a task can end on. Nothing leaves one except by the rule below. */
export const TERMINAL_TASK_STATUSES: readonly TaskStatus[] = ['completed', 'cancelled', 'expired'];

/** True where a status is one a task never comes back from on its own. */
function isTerminal(status: TaskStatus): boolean {
  return TERMINAL_TASK_STATUSES.includes(status);
}

/**
 * What happens when a status change is asked for.
 *
 * Four rules, in the order they are checked.
 *
 * 1. **A task is only ever released by promotion.** Nothing moves a task back to
 *    `released`, and nothing writes `pending` at all, which is the status plan
 *    section 4.9 reserves and leaves unused.
 * 2. **Asking for the status a task already holds changes nothing.** It is what a
 *    retried send looks like, and it must not append a second event or file a
 *    second diary entry.
 * 3. **A completion is final.** The gardener said the work happened, and nothing
 *    the engine later concludes overrides a fact it was told.
 * 4. **A completion beats a cancellation and an expiry, but only the gardener's.**
 *    This is the one row of the lattice that comes from the vision rather than
 *    from engineering: the engine assumed a job was not done, the gardener says
 *    it was, and the gardener wins. Both events stay in the log, because the
 *    pair is the evidence that the engine's assumption was wrong. The engine
 *    itself may not perform that move: an engine that could complete a task it
 *    had already given up on would be inventing the very fact it is waiting for.
 *
 * @param from - The status the task holds now.
 * @param to - The status being asked for.
 * @param actor - Who is asking.
 * @returns Whether it is a change, a repeat, or refused.
 */
export function statusChangeVerdict(
  from: TaskStatus,
  to: TaskStatus,
  actor: StatusActor,
): StatusChangeVerdict {
  if (to === 'released' || to === 'pending') return 'refused';
  if (from === to) return 'repeat';
  if (from === 'completed') return 'refused';
  if (!isTerminal(from)) return 'change';
  return to === 'completed' && actor === 'user' ? 'change' : 'refused';
}
