import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';
import { localHourIn } from '../timezone.js';

export const DAILY_PASS_LOCAL_HOUR = 5;

const dueRowSchema = z.object({
  id: z.uuid(),
  locations: z.object({ timezone: z.string().min(1) }),
});

export interface DueSpace {
  readonly id: string;
  readonly timeZone: string;
}

export function spacesDueAt(
  spaces: readonly DueSpace[],
  at: Date,
  localHour: number,
): readonly DueSpace[] {
  return spaces.filter((space) => localHourIn(space.timeZone, at) === localHour);
}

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
