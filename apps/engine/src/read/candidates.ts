import type { SlotValue, TaskCandidate, TaskCandidateStatus } from '@trellis/domain';

import { taskCandidateRowSchema } from '../rows.js';
import { readRows, type EngineClient } from '../supabase.js';

// PostgREST sends an .in() filter in the GET query string, which servers cap well below a whole pass of keys.
const CANDIDATE_KEYS_PER_READ = 25;

// Inngest memoises a step result, so the pass clock is one value per run and the same on every retry.
export function candidateKey(candidate: TaskCandidate, at: Date): string {
  return `${candidate.id}:${at.toISOString()}`;
}

export interface DecidedCandidate {
  readonly rowId: string;
  readonly status: TaskCandidateStatus;
  readonly reason: string | null;
  readonly slotValues: Readonly<Record<string, SlotValue>>;
}

async function readKeyBatch(
  client: EngineClient,
  candidateKeys: readonly string[],
): Promise<readonly (readonly [string, DecidedCandidate])[]> {
  const rows = await readRows(
    'task_candidates',
    () =>
      client
        .from('task_candidates')
        .select('id,candidate_key,status,reason,slot_values')
        .in('candidate_key', candidateKeys),
    taskCandidateRowSchema,
  );
  return rows.map((row) => [
    row.candidate_key,
    { rowId: row.id, status: row.status, reason: row.reason, slotValues: row.slot_values },
  ]);
}

export async function readDecidedCandidates(
  client: EngineClient,
  candidateKeys: readonly string[],
): Promise<ReadonlyMap<string, DecidedCandidate>> {
  const decided = new Map<string, DecidedCandidate>();
  for (let from = 0; from < candidateKeys.length; from += CANDIDATE_KEYS_PER_READ) {
    const batch = candidateKeys.slice(from, from + CANDIDATE_KEYS_PER_READ);
    for (const [key, entry] of await readKeyBatch(client, batch)) decided.set(key, entry);
  }
  return decided;
}
