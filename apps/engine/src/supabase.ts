import type { Database } from '@trellis/db/database';
import { send, type Responded } from '@trellis/db/postgrest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';

import { loadEngineEnv, type EngineEnv } from './env.js';

// PostgREST rather than a Postgres connection, because `db.<ref>.supabase.co` resolves to IPv6
// only. https://supabase.com/docs/guides/database/connecting-to-postgres
export type EngineClient = SupabaseClient<Database>;

export function createEngineClient(env: EngineEnv = loadEngineEnv()): EngineClient {
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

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
