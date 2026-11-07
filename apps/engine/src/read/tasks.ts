import {
  WEEKLY_RELEASE_WINDOW_DAYS,
  addDays,
  diaryLines,
  isWatering,
  type Task,
} from '@trellis/domain';
import {
  DAYS_HELD_BEFORE_JUMPING,
  NOTHING_HELD,
  RECENT_RELEASE_DAYS,
  TEMPLATES_BY_ID,
  WEEKLY_BUDGET_REFUSAL,
  heldAfter,
  heldKeysOf,
  plantingsToldTooLate,
  releasedAgainstTheWeek,
  TOO_LATE_TEMPLATE_ID,
  type HeldEvent,
  type HeldSince,
} from '@trellis/task-engine';

import type { z } from 'zod';

import { calendarDayIn } from '../timezone.js';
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

// decisions/0002: a stored task this build has no template for is a stale row, not a card.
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

export async function readCompletedInWindow(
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
        .eq('status', 'completed')
        .gte('window_end', at.toISOString())
        .order('created_at'),
    taskRowSchema,
  );
  return tasksFrom(rows);
}

export async function readCardsThisWeek(
  client: EngineClient,
  spaceId: string,
  at: Date,
): Promise<readonly Task[]> {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS);
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select(TASK_COLUMNS)
        .eq('garden_space_id', spaceId)
        .gt('created_at', from.toISOString())
        .order('created_at'),
    taskRowSchema,
  );
  return tasksFrom(rows);
}

export async function readRecentlyReleasedTasks(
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
        .in('status', ['released', 'completed', 'expired'])
        .gt('created_at', addDays(at, -RECENT_RELEASE_DAYS).toISOString())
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

const noticeSchema = taskRowSchema.pick({
  template_id: true,
  planting_id: true,
});

export async function readPlantingsToldTooLate(
  client: EngineClient,
  spaceId: string,
): Promise<ReadonlySet<string>> {
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select('template_id,planting_id')
        .eq('garden_space_id', spaceId)
        .eq('template_id', TOO_LATE_TEMPLATE_ID),
    noticeSchema,
  );
  return plantingsToldTooLate(rows);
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

const HELD_LOOKBACK_DAYS = 3 * DAYS_HELD_BEFORE_JUMPING;

const heldRowSchema = taskRowSchema.pick({
  template_id: true,
  planting_id: true,
  slot_values: true,
  created_at: true,
});

type HeldRow = z.infer<typeof heldRowSchema>;

function heldEventOf(
  row: HeldRow,
  outcome: HeldEvent['outcome'],
): { on: string; event: HeldEvent } | null {
  const family = TEMPLATES_BY_ID.get(row.template_id)?.family;
  if (family === undefined) return null;
  const keys = heldKeysOf(row, family);
  return { on: row.created_at, event: { keys, outcome } };
}

export async function readHeldSince(
  client: EngineClient,
  spaceId: string,
  timeZone: string,
  at: Date,
): Promise<HeldSince> {
  const from = addDays(at, -HELD_LOOKBACK_DAYS).toISOString();
  const refused = await readRows(
    'task_candidates',
    () =>
      client
        .from('task_candidates')
        .select('template_id, planting_id, slot_values, created_at')
        .eq('garden_space_id', spaceId)
        .eq('status', 'rejected')
        .like('reason', `${WEEKLY_BUDGET_REFUSAL}%`)
        .gt('created_at', from)
        .order('created_at'),
    heldRowSchema,
  );
  const released = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select('template_id, planting_id, slot_values, created_at')
        .eq('garden_space_id', spaceId)
        .gt('created_at', from)
        .order('created_at'),
    heldRowSchema,
  );
  const history = [
    ...refused.map((row) => heldEventOf(row, 'held')),
    ...released.map((row) => heldEventOf(row, 'released')),
  ]
    .filter((entry) => entry !== null)
    .sort((left, right) => new Date(left.on).getTime() - new Date(right.on).getTime());
  return history.reduce<HeldSince>(
    (held, { on, event }) => heldAfter(held, [event], calendarDayIn(timeZone, new Date(on))),
    NOTHING_HELD,
  );
}
