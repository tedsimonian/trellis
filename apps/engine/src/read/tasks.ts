import {
  WEEKLY_RELEASE_WINDOW_DAYS,
  addDays,
  diaryLines,
  isWatering,
  type Task,
} from '@trellis/domain';
import { TEMPLATES_BY_ID, releasedAgainstTheWeek } from '@trellis/task-engine';

import { taskRowSchema, type TaskRow } from '../rows.js';
import { readRows, type EngineClient } from '../supabase.js';

const TASK_COLUMNS =
  'id,garden_space_id,planting_id,subject_task_id,candidate_id,template_id,slot_values,crop_version,' +
  'headline,card_body,instructions,diary_headline,diary_note,success_criterion,' +
  'urgency,weather_dependent,window_start,window_end,status,created_at';

// PostgREST sends a timestamp as a string, so it is turned into a Date here.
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
    ...diaryLines(row.diary_headline, row.diary_note),
    success_criterion: row.success_criterion,
    urgency: row.urgency,
    weather_dependent: row.weather_dependent,
    window_start: new Date(row.window_start),
    window_end: new Date(row.window_end),
    status: row.status,
    created_at: new Date(row.created_at),
  };
}

// Decision 0002: a stored task this build has no template for is a stale row, not a card.
function tasksFrom(rows: readonly TaskRow[]): readonly Task[] {
  return rows.filter((row) => TEMPLATES_BY_ID.has(row.template_id)).map(taskFrom);
}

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
  return tasksFrom(rows);
}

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
  return tasksFrom(rows);
}

const templateOnlySchema = taskRowSchema.pick({ template_id: true });
const weekCardSchema = taskRowSchema.pick({
  template_id: true,
  planting_id: true,
  created_at: true,
});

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
        .select('template_id')
        .eq('garden_space_id', spaceId)
        .gte('created_at', dayStart.toISOString())
        .lt('created_at', dayEnd.toISOString()),
    templateOnlySchema,
  );
  return rows.filter((row) => {
    const family = TEMPLATES_BY_ID.get(row.template_id)?.family;
    return family === undefined || !isWatering(family);
  }).length;
}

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
        .select('template_id, planting_id, created_at')
        .in('garden_space_id', [...spaceIds])
        .gt('created_at', from.toISOString()),
    weekCardSchema,
  );
  return releasedAgainstTheWeek(
    rows.map((row) => ({ ...row, created_at: new Date(row.created_at) })),
  );
}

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
  return tasksFrom(rows);
}
