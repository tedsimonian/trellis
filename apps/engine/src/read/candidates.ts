import type { SlotValue, TaskCandidate, TaskCandidateStatus, Urgency } from '@trellis/domain';

import { taskCandidateRowSchema, type TaskCandidateRow } from '../rows.js';
import { readRows, type EngineClient } from '../supabase.js';

// PostgREST sends an .in() filter in the GET query string, which servers cap well below a whole pass of keys.
const CANDIDATE_KEYS_PER_READ = 25;

export function candidateKey(candidate: TaskCandidate, at: Date): string {
  return `${candidate.id}:${at.toISOString()}`;
}

export interface DecidedCandidate {
  readonly rowId: string;
  readonly status: TaskCandidateStatus;
  readonly reason: string | null;
  readonly templateId: string;
  readonly slotValues: Readonly<Record<string, SlotValue>>;
  readonly urgency: Urgency;
  readonly weatherDependent: boolean;
  readonly windowStart: Date;
  readonly windowEnd: Date;
}

async function readKeyBatch(
  client: EngineClient,
  candidateKeys: readonly string[],
): Promise<readonly (readonly [string, DecidedCandidate])[]> {
  const rows: readonly TaskCandidateRow[] = await readRows(
    'task_candidates',
    () =>
      client
        .from('task_candidates')
        .select(
          'id,candidate_key,status,reason,template_id,slot_values,urgency,weather_dependent,window_start,window_end',
        )
        .in('candidate_key', candidateKeys),
    taskCandidateRowSchema,
  );
  return rows.map((row) => [
    row.candidate_key,
    {
      rowId: row.id,
      status: row.status,
      reason: row.reason,
      templateId: row.template_id,
      slotValues: row.slot_values,
      urgency: row.urgency,
      weatherDependent: row.weather_dependent,
      windowStart: new Date(row.window_start),
      windowEnd: new Date(row.window_end),
    },
  ]);
}

/**
 * Reads the candidates in small batches, because PostgREST sends an `.in()` filter in the GET query
 * string and servers cap its length well below a whole pass of keys.
 */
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
