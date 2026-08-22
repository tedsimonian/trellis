import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';
import { localHourIn } from '../timezone.js';

/**
 * Which gardens a pass is for, decided by the clock in the garden rather than
 * by the clock in the data centre.
 *
 * Section 3.2 puts scheduling on Inngest and section 5.7 runs the daily pass at
 * five in the morning, local. Local to the garden and not to the gardener: a
 * space's day is its own, and a Minneapolis bed does not become a Seoul bed
 * because its owner moved. `locations.timezone` is therefore the bucket, and the
 * cron runs every hour so that every bucket gets its own morning.
 */

/**
 * The hour of the garden's own morning a daily pass runs at.
 *
 * Five, from section 5.7's own sequence diagram. Early enough that the day's
 * jobs are waiting before anybody is, and late enough that the forecast the
 * pass reads is the one issued for that day.
 */
export const DAILY_PASS_LOCAL_HOUR = 5;

const dueRowSchema = z.object({
  id: z.uuid(),
  locations: z.object({ timezone: z.string().min(1) }),
});

/** A live garden space and the timezone its day is counted in. */
export interface DueSpace {
  readonly id: string;
  readonly timeZone: string;
}

/**
 * The spaces whose own local clock reads a given hour.
 *
 * Pure, so the bucket rule is testable without a database and without waiting
 * for five in the morning anywhere.
 *
 * @param spaces - Every live space and its timezone.
 * @param at - The instant the cron fired.
 * @param localHour - The hour a pass is due at, 0 to 23.
 * @returns The spaces due now, in the order they were given.
 */
export function spacesDueAt(
  spaces: readonly DueSpace[],
  at: Date,
  localHour: number,
): readonly DueSpace[] {
  return spaces.filter((space) => localHourIn(space.timeZone, at) === localHour);
}

/**
 * Every live garden space, with the timezone its location carries.
 *
 * @param client - The database client.
 * @returns The spaces.
 */
export async function readLiveSpaces(client: EngineClient): Promise<readonly DueSpace[]> {
  const rows = await readRows(
    'garden_spaces',
    () =>
      client
        .from('garden_spaces')
        .select('id,locations!inner(timezone)')
        .is('archived_at', null)
        .order('id'),
    dueRowSchema,
  );
  return rows.map((row) => ({ id: row.id, timeZone: row.locations.timezone }));
}
