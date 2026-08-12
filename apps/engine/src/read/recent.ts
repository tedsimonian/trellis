import { addDays } from '@trellis/domain';
import type { ReviewDiaryNote } from '@trellis/agent';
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
 * Both are user content and both are passed to the model as delimited data
 * rather than as instruction. `packages/agent` does that framing; this only
 * reads.
 */

/** How far back the reviewer is shown, in days. Section 5.8: the last 14 days. */
const REVIEW_HISTORY_DAYS = 14;

/** The diary voices the reviewer is shown. A curator note is about a record, not a garden. */
const diaryRowSchema = z.object({
  effective_at: z.string().min(1),
  actor: z.enum(['user', 'engine']),
  body: z.string().min(1),
});

const headlineRowSchema = z.object({ headline: z.string().min(1) });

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
        .select('effective_at,actor,body')
        .eq('garden_space_id', spaceId)
        .gte('effective_at', from.toISOString())
        .in('actor', ['user', 'engine'])
        .order('effective_at', { ascending: true }),
    diaryRowSchema,
  );
  return rows.map((row) => ({
    effective_on: calendarDayIn(timeZone, new Date(row.effective_at)),
    actor: row.actor,
    body: row.body,
  }));
}

/**
 * What this space has already been asked to do, oldest first.
 *
 * @param client - The database client.
 * @param spaceId - The space.
 * @param at - The instant the pass is running at.
 * @returns The headlines, oldest first.
 */
export async function readRecentHeadlines(
  client: EngineClient,
  spaceId: string,
  at: Date,
): Promise<readonly string[]> {
  const from = addDays(at, -REVIEW_HISTORY_DAYS);
  const rows = await readRows(
    'tasks',
    () =>
      client
        .from('tasks')
        .select('headline')
        .eq('garden_space_id', spaceId)
        .gte('created_at', from.toISOString())
        .order('created_at', { ascending: true }),
    headlineRowSchema,
  );
  return rows.map((row) => row.headline);
}
