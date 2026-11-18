import { send, type Responded } from '@trellis/db/postgrest';
import type { SecretKeyClient } from '@trellis/db/secret-key-client';
import type { z } from 'zod';

export type EngineClient = SecretKeyClient;

export interface RespondedWithData extends Responded {
  readonly data: unknown;
}

export async function readRows<TRow>(
  table: string,
  request: () => PromiseLike<RespondedWithData>,
  rowSchema: z.ZodType<TRow>,
): Promise<readonly TRow[]> {
  const { data } = await send(table, request);
  return rowSchema.array().parse(data);
}

export async function readOne<TRow>(
  table: string,
  request: () => PromiseLike<RespondedWithData>,
  rowSchema: z.ZodType<TRow>,
): Promise<TRow | null> {
  const rows = await readRows(table, request, rowSchema);
  if (rows.length > 1) throw new Error(`${table}: expected at most one row, got ${rows.length}.`);
  return rows[0] ?? null;
}
