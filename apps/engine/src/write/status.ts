import { send } from '@trellis/db/postgrest';
import type { StatusReason, TaskStatus } from '@trellis/domain';

import type { DiaryLines } from '../copy.js';
import type { EngineClient } from '../supabase.js';

/**
 * The one write path for a status change, which writes the diary entry with it.
 *
 * `set_task_status` is a `SECURITY DEFINER` function that derives the actor from
 * whether there is a signed-in caller rather than from what the caller says. The
 * engine holds a secret key and therefore has no `auth.uid()`, which is what
 * makes `engine` the only actor it can claim. A signed-in caller passing
 * `engine` is refused by the function, and that is the whole of why the actor is
 * not a parameter anything can lie about.
 *
 * The entry lands in the same transaction as the event, which is `0015`'s own
 * argument and not a convenience: written from here in a second statement it
 * would be a second transaction, and a crash between the two would leave a
 * cancelled task with nothing in the book saying why.
 *
 * Which words the entry carries depends on which entry it is, and the function
 * decides. A completion files the task's own two lines and refuses any supplied
 * with it, because a caller that could write the diary could write anything into
 * the one record the product asks a gardener to trust. A cancellation and an
 * engine expiry are the agent speaking about its own decision, no template
 * covers them, and the call is refused without both lines.
 */

/** One status change, as the engine makes it. */
export interface StatusChange {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly reason: StatusReason;
  /** The human sentence for the event log. `reason` carries the fact. */
  readonly detail: string;
  /** When the work, or the lack of it, actually happened. */
  readonly effectiveAt: Date;
  /** The entry's own two lines, for the statuses no template covers. */
  readonly diary: DiaryLines;
}

/**
 * Moves a task to a new status, appending the event and filing the entry.
 *
 * @param client - The database client.
 * @param change - What changed, why, when it happened, and what the book says.
 * @returns True when it changed, false when the same change had already landed.
 * @throws {Error} When the function refuses the change.
 */
export async function setTaskStatus(client: EngineClient, change: StatusChange): Promise<boolean> {
  const { data } = await send('set_task_status', () =>
    client.rpc('set_task_status', {
      p_task: change.taskId,
      p_status: change.status,
      p_actor: 'engine',
      p_reason: change.reason,
      p_detail: change.detail,
      p_effective: change.effectiveAt.toISOString(),
      p_diary_headline: change.diary.headline,
      p_diary_note: change.diary.note,
    }),
  );
  return data === true;
}
