import { MILLISECONDS_PER_MINUTE } from '@trellis/domain';
import { z } from 'zod';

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

/**
 * Starts the next read a while before the cursor, because Postgres stamps `received_at` when a
 * transaction starts, so a row can commit after a later one has been read.
 */
export function readFromOf(cursor: string | null): string | null {
  if (cursor === null) return null;
  const time = instantOf(cursor);
  return time === null ? null : new Date(time - OVERLAP_MS).toISOString();
}

function receivedInstantOf(row: unknown): number | null {
  const parsed = receivedSchema.safeParse(row);
  return parsed.success ? instantOf(parsed.data.received_at) : null;
}

function laterOf(latest: number | null, time: number | null): number | null {
  if (time === null) return latest;
  return latest === null ? time : Math.max(latest, time);
}

export function cursorAfter(cursor: string | null, rows: readonly unknown[]): string | null {
  const start = cursor === null ? null : instantOf(cursor);
  const latest = rows.map(receivedInstantOf).reduce(laterOf, start);
  return latest === null ? null : new Date(latest).toISOString();
}
