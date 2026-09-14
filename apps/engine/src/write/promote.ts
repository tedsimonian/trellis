import { send } from '@trellis/db/postgrest';
import type { JudgedCandidate, Task, TaskCandidate, UnitPreferences } from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';
import { z } from 'zod';

import type { EngineClient } from '../supabase.js';

const insertedRowSchema = z.object({ id: z.uuid(), template_id: z.string().min(1) });

function candidateRow(judged: JudgedCandidate): Record<string, unknown> {
  const candidate = judged.candidate;
  return {
    garden_space_id: candidate.garden_space_id,
    planting_id: candidate.planting_id,
    rule_id: candidate.rule_id,
    template_id: candidate.template_id,
    slot_values: candidate.slot_values,
    urgency: candidate.urgency,
    weather_dependent: candidate.weather_dependent,
    window_start: candidate.window_start.toISOString(),
    window_end: candidate.window_end.toISOString(),
    justification: candidate.justification,
    subject_task_id: candidate.subject_task_id,
    status: judged.status,
    reason: judged.reason,
  };
}

// PostgREST returns an insert's rows in the order they were sent.
function identitiesInOrder(
  table: string,
  data: unknown,
  sentTemplateIds: readonly string[],
): readonly string[] {
  const rows = insertedRowSchema.array().parse(data);
  if (rows.length !== sentTemplateIds.length) {
    throw new Error(
      `${table}: sent ${sentTemplateIds.length} rows and got ${rows.length} identities back.`,
    );
  }
  return rows.map((row, index) => {
    const expected = sentTemplateIds[index];
    if (row.template_id !== expected) {
      throw new Error(
        `${table}: row ${index} came back as ${row.template_id} and was sent as ${expected ?? 'nothing'}.`,
      );
    }
    return row.id;
  });
}

export async function recordCandidates(
  client: EngineClient,
  judged: readonly JudgedCandidate[],
): Promise<readonly string[]> {
  if (judged.length === 0) return [];
  const { data } = await send('task_candidates', () =>
    client.from('task_candidates').insert(judged.map(candidateRow)).select('id,template_id'),
  );
  return identitiesInOrder(
    'task_candidates',
    data,
    judged.map((entry) => entry.candidate.template_id),
  );
}

export interface ApprovedCandidate {
  readonly candidate: TaskCandidate;
  readonly candidateRowId: string;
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
  at: Date,
  units: UnitPreferences,
): Promise<readonly Task[]> {
  const released: Task[] = [];
  for (const entry of approved) {
    const task = synthesise(entry.candidate, at, units);
    released.push({ ...task, id: await promoteOne(client, entry.candidateRowId, task) });
  }
  return released;
}
