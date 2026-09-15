import { send } from '@trellis/db/postgrest';
import type { StatusReason, TaskStatus } from '@trellis/domain';

import type { StatusDiaryLines } from '../copy.js';
import type { EngineClient } from '../supabase.js';

export interface StatusChange {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly reason: StatusReason;
  readonly detail: string;
  readonly effectiveAt: Date;
  readonly diary: StatusDiaryLines;
}

export async function setTaskStatus(client: EngineClient, change: StatusChange): Promise<boolean> {
  const { data } = await send('set_task_status', () =>
    client.rpc('set_task_status', {
      p_task: change.taskId,
      p_status: change.status,
      // A secret-key caller has no auth.uid(), so engine is the only actor it can claim.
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
