import { addDays, lastUsableDate, TASK_STATUS_VALUES } from '@trellis/domain';
import type { ReviewDiaryNote, ReviewTaskRecord } from '@trellis/agent';
import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';
import { calendarDayIn } from '../timezone.js';

const REVIEW_HISTORY_DAYS = 14;

const diaryRowSchema = z.object({
  effective_at: z.string().min(1),
  actor: z.enum(['user', 'engine']),
  headline: z.string().min(1),
  body: z.string().min(1),
});

const taskRowSchema = z.object({
  headline: z.string().min(1),
  created_at: z.string().min(1),
  status: z.enum(TASK_STATUS_VALUES),
  window_end: z.string().min(1),
});

export async function readDiaryWindow(
  client: EngineClient,
  spaceId: string,
  at: Date,
  timeZone: string,
): Promise<readonly ReviewDiaryNote[]> {
  const from = addDays(at, -REVIEW_HISTORY_DAYS);
  const rows = await readRows(
    'diary_entries',
    () =>
      client
        .from('diary_entries')
        .select('effective_at,actor,headline,body')
        .eq('garden_space_id', spaceId)
        .gte('effective_at', from.toISOString())
        .in('actor', ['user', 'engine'])
        .order('effective_at', { ascending: true }),
    diaryRowSchema,
  );
  return rows.map((row) => ({
    effective_on: calendarDayIn(timeZone, new Date(row.effective_at)),
    actor: row.actor,
    headline: row.headline,
    body: row.body,
  }));
}

export async function readRecentTasks(
  client: EngineClient,
  spaceId: string,
  at: Date,
  timeZone: string,
): Promise<readonly ReviewTaskRecord[]> {
  const from = addDays(at, -REVIEW_HISTORY_DAYS);
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select('headline,created_at,status,window_end')
        .eq('garden_space_id', spaceId)
        .gte('created_at', from.toISOString())
        .order('created_at', { ascending: true }),
    taskRowSchema,
  );
  return rows.map((row) => ({
    asked_on: calendarDayIn(timeZone, new Date(row.created_at)),
    headline: row.headline,
    status: row.status,
    window_closes_on: lastUsableDate({ window_end: new Date(row.window_end) }),
  }));
}
