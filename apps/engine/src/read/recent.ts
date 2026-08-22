import { addDays, lastUsableDate, TASK_STATUS_VALUES } from '@trellis/domain';
import type { ReviewDiaryNote, ReviewTaskRecord } from '@trellis/agent';
import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';
import { calendarDayIn } from '../timezone.js';

/**
 * The two weeks of history the reviewer is shown.
 *
 * Section 5.8 names what the review pass receives, and the last fourteen days
 * of diary and task history is the half no predicate can express: "is this the
 * third watering reminder in five days when the diary says the gardener
 * complained about overwatering" is a judgement, and it needs the fortnight.
 *
 * Only the diary is user content. The task history is this product's own copy
 * about its own past requests, and passing it to the model as the gardener's
 * word is what made the reviewer read "Protect the radish from the heat" as a
 * report that the gardener had done it. `packages/agent` does the framing; this
 * only reads, and it reads the three fields that separate a request from a
 * report.
 */

/** How far back the reviewer is shown, in days. Section 5.8: the last 14 days. */
const REVIEW_HISTORY_DAYS = 14;

/** The diary voices the reviewer is shown. A curator note is about a record, not a garden. */
const diaryRowSchema = z.object({
  effective_at: z.string().min(1),
  actor: z.enum(['user', 'engine']),
  headline: z.string().min(1),
  body: z.string().min(1),
});

/**
 * One past task, in the four fields that say what it was and where it stands.
 *
 * `status` is checked against the catalogue rather than taken as free text,
 * because the reviewer is told in as many words that `completed` is the one
 * value meaning the gardener did the work.
 */
const taskRowSchema = z.object({
  headline: z.string().min(1),
  created_at: z.string().min(1),
  status: z.enum(TASK_STATUS_VALUES),
  window_end: z.string().min(1),
});

/**
 * The diary window for one space, oldest first.
 *
 * @param client - The database client.
 * @param spaceId - The space.
 * @param at - The instant the pass is running at.
 * @param timeZone - The garden's own timezone, which its dates are filed in.
 * @returns The notes, oldest first.
 */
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

/**
 * What this space has already been asked to do, oldest first.
 *
 * The headline alone was not enough and read as a confession: a headline with no
 * date looks like today's, one with no status looks answered, and one with no
 * window says nothing about whether the weather it was asked for has passed.
 * All three come off the same row and none of them costs another read.
 *
 * The two dates are read differently on purpose, and unifying them is the fault
 * to avoid rather than the tidying to do. `asked_on` is a moment in somebody's
 * life, so it is stated in the garden's own zone the way the diary's dates are.
 * `window_closes_on` is the last day a job can still be done on, which is
 * `lastUsableDate` in `@trellis/domain` and nothing else: it steps back from an
 * exclusive end and reads in UTC, because the engine places every window on a
 * UTC day boundary. A second reading of a window end is exactly what that
 * function exists to prevent, and a reviewer naming a different last day from
 * the task card, the window bar, the completion picker, the season sheet and
 * the engine's own `closed_on` slot is this branch's own defect again.
 *
 * @param client - The database client.
 * @param spaceId - The space.
 * @param at - The instant the pass is running at.
 * @param timeZone - The garden's own timezone, which the day it was asked on is stated in.
 * @returns The tasks, oldest first.
 */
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
