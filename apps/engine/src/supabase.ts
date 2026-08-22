import { send, type LooseDatabase, type Responded } from '@trellis/db/postgrest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';

import { loadEngineEnv, type EngineEnv } from './env.js';

/**
 * How the engine reaches the database.
 *
 * PostgREST rather than a Postgres connection, because `db.<ref>.supabase.co`
 * resolves to IPv6 only and a deployed function has no more of an IPv6 route
 * than this machine does. Every response is parsed with Zod at the boundary, so
 * the client's own schema is the loose one and the checking happens here.
 *
 * The key is the secret one. The engine is not the signed-in role: it reads
 * across every profile and it is the only thing in the product that may INSERT
 * a task, and the publishable key holds neither privilege.
 */
export type EngineClient = SupabaseClient<LooseDatabase>;

/**
 * Opens a client against the project the environment names.
 *
 * No session and no storage: this runs against a secret key with no user
 * behind it, so there is nothing to persist and nothing to refresh.
 *
 * @param env - The engine's credentials. Read from the environment by default.
 * @returns A client for that project.
 */
export function createEngineClient(env: EngineEnv = loadEngineEnv()): EngineClient {
  return createClient<LooseDatabase>(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** A response that carries rows, which is every read this engine makes. */
export interface RespondedWithData extends Responded {
  readonly data: unknown;
}

/**
 * Sends one read and parses every row it returned.
 *
 * The schema is not decoration. A generated database type would describe what
 * the schema said last time it was generated; this checks the bytes the server
 * actually sent, which is the only thing that can catch a column that was
 * renamed under a running deployment.
 *
 * @param table - The table being read, named in any failure.
 * @param request - Builds and sends the request.
 * @param rowSchema - The shape each row must have.
 * @returns The parsed rows.
 * @throws {Error} When the request fails or a row is not the shape expected.
 */
export async function readRows<TRow>(
  table: string,
  request: () => PromiseLike<RespondedWithData>,
  rowSchema: z.ZodType<TRow>,
): Promise<readonly TRow[]> {
  const { data } = await send(table, request);
  return rowSchema.array().parse(data);
}

/**
 * The same read, where exactly one row is expected and none is a real answer.
 *
 * @param table - The table being read.
 * @param request - Builds and sends the request.
 * @param rowSchema - The shape the row must have.
 * @returns The row, or null when the table held none.
 * @throws {Error} When the request fails or more than one row came back.
 */
export async function readOne<TRow>(
  table: string,
  request: () => PromiseLike<RespondedWithData>,
  rowSchema: z.ZodType<TRow>,
): Promise<TRow | null> {
  const rows = await readRows(table, request, rowSchema);
  if (rows.length > 1) throw new Error(`${table}: expected at most one row, got ${rows.length}.`);
  return rows[0] ?? null;
}
