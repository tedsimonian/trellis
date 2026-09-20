import { supabase } from '../backend/supabase';

import type { PostStatus, SendOutcome } from './send';

// Postgres codes: `P0001` is a `RAISE EXCEPTION` with no code of its own, `23514` a check constraint
// and `23503` a foreign key. https://www.postgresql.org/docs/current/errcodes-appendix.html
const REFUSAL_CODES: ReadonlySet<string> = new Set(['P0001', '23514', '23503']);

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

  const moved: unknown = response.data;
  return moved === true ? { kind: 'written' } : { kind: 'repeat' };
};
