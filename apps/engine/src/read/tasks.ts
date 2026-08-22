import { WEEKLY_RELEASE_WINDOW_DAYS, addDays, type Task } from '@trellis/domain';

import { taskRowSchema, type TaskRow } from '../rows.js';
import { readRows, type EngineClient } from '../supabase.js';

/**
 * The tasks a pass has to know about before it generates anything.
 *
 * Three counts, and each one exists because a cap in the validator reads it:
 * what is still open in this space, what this space has already had today, and
 * what this gardener has had in the trailing week. The last is counted across
 * every space they own, because the budget it is checked against is their time
 * and a bed does not have any.
 */

/** Every column of a task, so that a row read back is the same shape as one written. */
const TASK_COLUMNS =
  'id,garden_space_id,planting_id,subject_task_id,candidate_id,template_id,slot_values,crop_version,' +
  'headline,card_body,instructions,diary_headline,diary_note,success_criterion,' +
  'urgency,weather_dependent,window_start,window_end,status,created_at';

/**
 * Turns a row into the domain's own task.
 *
 * The four timestamps become real dates here, at the one boundary that reads
 * them, so nothing below this file has to remember that PostgREST sends
 * strings.
 *
 * @param row - The row as the database sent it.
 * @returns The task.
 */
function taskFrom(row: TaskRow): Task {
  return {
    id: row.id,
    garden_space_id: row.garden_space_id,
    planting_id: row.planting_id,
    subject_task_id: row.subject_task_id,
    candidate_id: row.candidate_id,
    template_id: row.template_id,
    slot_values: row.slot_values,
    crop_version: row.crop_version,
    headline: row.headline,
    card_body: row.card_body,
    instructions: row.instructions,
    diary_headline: row.diary_headline,
    diary_note: row.diary_note,
    success_criterion: row.success_criterion,
    urgency: row.urgency,
    weather_dependent: row.weather_dependent,
    window_start: new Date(row.window_start),
    window_end: new Date(row.window_end),
    status: row.status,
    created_at: new Date(row.created_at),
  };
}

/**
 * Every task still released in a space.
 *
 * Released and not merely unfinished: a cancelled or expired task is not open,
 * and suppressing a duplicate against one would stall a garden on the day after
 * a job was declined.
 *
 * @param client - The database client.
 * @param spaceId - The space.
 * @returns The open tasks, oldest first.
 */
export async function readOpenTasks(
  client: EngineClient,
  spaceId: string,
): Promise<readonly Task[]> {
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select(TASK_COLUMNS)
        .eq('garden_space_id', spaceId)
        .eq('status', 'released')
        .order('created_at'),
    taskRowSchema,
  );
  return rows.map(taskFrom);
}

/**
 * Every released task in a space whose window closed with nothing said about it.
 *
 * `GenerationContext.unanswered`, and the set the expiry sweep narrows before it
 * acts. The window state is derived rather than written, so nothing has marked
 * these; they are simply released tasks nobody answered in time. A completion, a
 * cancellation or an expiry all move the status, so a task that has had any of
 * the three is not here.
 *
 * @param client - The database client.
 * @param spaceId - The space.
 * @param at - The instant the pass is running at, injected like every clock read.
 * @returns The tasks whose window closed before that instant, oldest first.
 */
export async function readUnansweredTasks(
  client: EngineClient,
  spaceId: string,
  at: Date,
): Promise<readonly Task[]> {
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select(TASK_COLUMNS)
        .eq('garden_space_id', spaceId)
        .eq('status', 'released')
        .lt('window_end', at.toISOString())
        .order('window_end'),
    taskRowSchema,
  );
  return rows.map(taskFrom);
}

/** The one column a count needs, since PostgREST has no count this client exposes cheaply. */
const idOnlySchema = taskRowSchema.pick({ id: true });

/**
 * How many tasks this space has already had released today.
 *
 * Today is the garden's own day, bounded by the two instants the caller worked
 * out from its timezone, because a per-day cap that reset at midnight UTC would
 * reset in the middle of a Minneapolis afternoon.
 *
 * @param client - The database client.
 * @param spaceId - The space.
 * @param dayStart - The first instant of the garden's day.
 * @param dayEnd - The first instant of the next one.
 * @returns The count.
 */
export async function countReleasedToday(
  client: EngineClient,
  spaceId: string,
  dayStart: Date,
  dayEnd: Date,
): Promise<number> {
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select('id')
        .eq('garden_space_id', spaceId)
        .gte('created_at', dayStart.toISOString())
        .lt('created_at', dayEnd.toISOString()),
    idOnlySchema,
  );
  return rows.length;
}

/**
 * How many tasks this gardener has had released in the trailing week.
 *
 * Across every space they own, which is why it takes the space ids rather than
 * one of them.
 *
 * @param client - The database client.
 * @param spaceIds - Every space the gardener owns.
 * @param at - The instant the pass is running at.
 * @returns The count.
 */
export async function countReleasedThisWeek(
  client: EngineClient,
  spaceIds: readonly string[],
  at: Date,
): Promise<number> {
  if (spaceIds.length === 0) return 0;
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS);
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select('id')
        .in('garden_space_id', [...spaceIds])
        .gt('created_at', from.toISOString()),
    idOnlySchema,
  );
  return rows.length;
}

/**
 * Every task still released across a whole garden, meaning every space one
 * gardener owns.
 *
 * The daily message is one message about one garden and not one per bed, so the
 * digest reads across the lot and names the single nearest thing. Plan section
 * 2.4: one push per user per day.
 *
 * @param client - The database client.
 * @param spaceIds - Every live space the gardener owns.
 * @returns The open tasks, oldest first.
 */
export async function readOpenTasksAcross(
  client: EngineClient,
  spaceIds: readonly string[],
): Promise<readonly Task[]> {
  if (spaceIds.length === 0) return [];
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select(TASK_COLUMNS)
        .in('garden_space_id', [...spaceIds])
        .eq('status', 'released')
        .order('created_at'),
    taskRowSchema,
  );
  return rows.map(taskFrom);
}
