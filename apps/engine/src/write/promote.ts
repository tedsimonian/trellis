import type { InsertRow } from '@trellis/db/database';
import { asJson, send } from '@trellis/db/postgrest';
import type { JudgedCandidate, Reading, Task, TaskCandidate } from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';
import { z } from 'zod';

import { candidateKey, readDecidedCandidates, type DecidedCandidate } from '../read/candidates.js';
import type { EngineClient } from '../supabase.js';

function candidateRow(judged: JudgedCandidate, at: Date): InsertRow<'task_candidates'> {
  const candidate = judged.candidate;
  return {
    candidate_key: candidateKey(candidate, at),
    garden_space_id: candidate.garden_space_id,
    planting_id: candidate.planting_id,
    rule_id: candidate.rule_id,
    template_id: candidate.template_id,
    slot_values: candidate.slot_values,
    urgency: candidate.urgency,
    weather_dependent: candidate.weather_dependent,
    window_start: candidate.window_start.toISOString(),
    window_end: candidate.window_end.toISOString(),
    justification: asJson(candidate.justification),
    subject_task_id: candidate.subject_task_id,
    status: judged.status,
    reason: judged.reason,
  };
}

export async function recordCandidates(
  client: EngineClient,
  judged: readonly JudgedCandidate[],
  at: Date,
): Promise<ReadonlyMap<string, DecidedCandidate>> {
  if (judged.length === 0) return new Map();
  await send('task_candidates', () =>
    client.from('task_candidates').upsert(
      judged.map((entry) => candidateRow(entry, at)),
      { onConflict: 'candidate_key', ignoreDuplicates: true },
    ),
  );
  const stored = await readDecidedCandidates(
    client,
    judged.map((entry) => candidateKey(entry.candidate, at)),
  );
  if (stored.size !== judged.length) {
    throw new Error(
      `task_candidates: sent ${judged.length} candidates and read back ${stored.size} rows.`,
    );
  }
  return stored;
}

export interface ApprovedCandidate {
  readonly candidate: TaskCandidate;
  readonly candidateRowId: string;
}

export interface Release {
  readonly at: Date;
  readonly reading: Reading;
}

async function promoteOne(
  client: EngineClient,
  candidateRowId: string,
  task: Task,
): Promise<string> {
  const { data } = await send('promote_candidate', () =>
    client.rpc('promote_candidate', {
      p_candidate: candidateRowId,
      p_headline: task.headline,
      p_card_body: task.card_body,
      p_instructions: task.instructions,
      p_diary_headline: task.diary_headline,
      p_diary_note: task.diary_note,
      p_success_criterion: task.success_criterion,
      p_crop_version: task.crop_version,
    }),
  );
  return z.uuid().parse(data);
}

export async function promoteTasks(
  client: EngineClient,
  approved: readonly ApprovedCandidate[],
  { at, reading }: Release,
): Promise<readonly Task[]> {
  const released: Task[] = [];
  for (const entry of approved) {
    const task = synthesise(entry.candidate, at, reading);
    released.push({ ...task, id: await promoteOne(client, entry.candidateRowId, task) });
  }
  return released;
}
