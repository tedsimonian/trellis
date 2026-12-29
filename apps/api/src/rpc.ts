import type { SupabaseClient } from '@supabase/supabase-js';

import { WriteRefusedByDatabase } from './failure.js';

const RAISED_BY_THE_FUNCTION = 'P0001';

interface RpcError {
  readonly message: string;
  readonly code?: string;
}

function raise(name: string, error: RpcError): never {
  if (error.code === RAISED_BY_THE_FUNCTION) throw new WriteRefusedByDatabase(error.message);
  throw new Error(`${name}: ${error.message}`);
}

export async function rpc<T>(
  client: SupabaseClient,
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  const response: { data: unknown; error: RpcError | null } = await client.rpc(name, args);
  if (response.error !== null) raise(name, response.error);
  return response.data as T;
}
