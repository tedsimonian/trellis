import { send } from '@trellis/db/postgrest';
import type { JudgedCandidate, Task, TaskCandidate, UnitPreferences } from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';
import { z } from 'zod';

import type { EngineClient } from '../supabase.js';

/**
 * Promotion, which is the only path by which a row reaches `tasks`.
 *
 * Two writes and an order that matters. Every candidate the pass judged is
 * recorded first, whichever way it went, because a drop that leaves nothing
 * behind reads as "we covered everything" when it did not. Then each approved
 * one is synthesised and handed to `promote_candidate`, which reads the row back
 * and builds the task from it.
 *
 * Nothing else in this repository reaches `tasks`, and nothing can: `0015`
 * revoked INSERT from the application role, so the function is the only door and
 * it refuses a candidate that is not approved.
 */

/** The identity Postgres gave an inserted row, against the row that produced it. */
const insertedRowSchema = z.object({ id: z.uuid(), template_id: z.string().min(1) });

/** One candidate row, in the columns `task_candidates` holds. */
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

/**
 * Matches the identities an insert returned against the rows that were sent.
 *
 * The engine's own candidate identifier is a deterministic string built from the
 * space, the planting, the family and the day, and `task_candidates.id` is a
 * uuid Postgres generates, so the two are matched by the order the rows were
 * sent in. PostgREST returns an insert's rows in that order, and the template id
 * on each row is asserted against the row it is paired with, so an ordering
 * change fails loudly rather than promoting a task against the reason for
 * another.
 *
 * @param table - The table written, for the message a mismatch raises.
 * @param data - What the insert returned.
 * @param sentTemplateIds - The template id of each row sent, in order.
 * @returns The row identity for each, in the same order.
 * @throws {Error} When the count or the order disagrees with what was sent.
 */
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

/**
 * Records every candidate the pass judged, and hands back the identity each got.
 *
 * Every candidate, whichever way it went, because a drop that leaves nothing
 * behind reads as "we covered everything" when it did not.
 *
 * @param client - The database client.
 * @param judged - Every candidate the validator and the reviewer judged.
 * @returns The row identity for each, in the same order.
 * @throws {Error} When the write fails or the rows come back out of order.
 */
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

/** One approved candidate, with the identity its recorded row was given. */
export interface ApprovedCandidate {
  readonly candidate: TaskCandidate;
  readonly candidateRowId: string;
}

/**
 * Promotes one approved candidate and returns the identity its task was given.
 *
 * `promote_candidate` is the only door into `tasks`: `0015` revoked the
 * application role's INSERT and the function reads the candidate row rather than
 * trusting its caller, so the space, the planting, the window, the urgency and
 * the subject all come from what was already recorded and cannot be restated
 * here. What synthesis produces is the language, and that is what is passed.
 *
 * It writes the release event too, so nothing here appends one.
 */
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
      // Both or neither. `observe.confirm` files no entry, because answering a
      // question is not something that happened in the garden.
      p_diary_headline: task.diary_headline,
      p_diary_note: task.diary_note,
      p_success_criterion: task.success_criterion,
      p_crop_version: task.crop_version,
    }),
  );
  return z.uuid().parse(data);
}

/**
 * Writes the tasks the pass released.
 *
 * The language is written here and not before, because synthesis is the one
 * step that turns a validated number into a sentence, and it needs the
 * gardener's own unit settings and the instant the task is created. Both are
 * injected: nothing under this call reads a clock or an account.
 *
 * @param client - The database client.
 * @param approved - The approved candidates and their recorded row identities.
 * @param at - The instant the pass is running at.
 * @param units - The gardener's two unit settings.
 * @returns The tasks as they were written, each carrying the identity its row
 *   was given rather than the deterministic one synthesis built.
 * @throws {Error} When the function refuses a candidate.
 */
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
