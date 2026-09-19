import type { SlotValue, TaskCandidateStatus } from '@trellis/domain';

import { taskCandidateRowSchema } from '../rows.js';
import { readRows, type EngineClient } from '../supabase.js';

export interface DecidedCandidate {
  readonly rowId: string;
  readonly status: TaskCandidateStatus;
  readonly reason: string | null;
  readonly slotValues: Readonly<Record<string, SlotValue>>;
}

export async function readDecidedCandidates(
  client: EngineClient,
  candidateKeys: readonly string[],
): Promise<ReadonlyMap<string, DecidedCandidate>> {
  if (candidateKeys.length === 0) return new Map();
  const rows = await readRows(
    'task_candidates',
    () =>
      client
        .from('task_candidates')
        .select('id,candidate_key,status,reason,slot_values')
        .in('candidate_key', candidateKeys),
    taskCandidateRowSchema,
  );
  return new Map(
    rows.map((row) => [
      row.candidate_key,
      { rowId: row.id, status: row.status, reason: row.reason, slotValues: row.slot_values },
    ]),
  );
}
