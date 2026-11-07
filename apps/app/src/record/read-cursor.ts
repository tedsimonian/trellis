import { MILLISECONDS_PER_MINUTE } from '@trellis/domain';
import { z } from 'zod';

// A row can commit after a later one has been read: Postgres stamps `received_at` when the
// transaction starts, not when it commits. https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT
const OVERLAP_MINUTES = 10;

const OVERLAP_MS = OVERLAP_MINUTES * MILLISECONDS_PER_MINUTE;

const receivedSchema = z.object({ received_at: z.string() });

function instantOf(said: string): number | null {
  const time = new Date(said).getTime();
  return Number.isNaN(time) ? null : time;
}

export function cursorFrom(stored: string | null): string | null {
  if (stored === null) return null;
  const time = instantOf(stored);
  return time === null ? null : new Date(time).toISOString();
}

export function readFromOf(cursor: string | null): string | null {
  if (cursor === null) return null;
  const time = instantOf(cursor);
  return time === null ? null : new Date(time - OVERLAP_MS).toISOString();
}

export function cursorAfter(cursor: string | null, rows: readonly unknown[]): string | null {
  let latest = cursor === null ? null : instantOf(cursor);
  for (const row of rows) {
    const held = receivedSchema.safeParse(row);
    if (!held.success) continue;
    const time = instantOf(held.data.received_at);
    if (time !== null && (latest === null || time > latest)) latest = time;
  }
  return latest === null ? null : new Date(latest).toISOString();
}
