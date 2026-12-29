import type { SupabaseClient } from '@supabase/supabase-js';

import { WriteRefusedByDatabase } from './failure.js';

const RAISED_BY_THE_FUNCTION = 'P0001';

interface RpcError {
  readonly message: string;
  readonly code?: string;
}

export class DatabaseCallFailed extends Error {
  readonly functionName: string;
  readonly code: string | undefined;

  constructor(functionName: string, error: { readonly message: string; readonly code?: string }) {
    super(`${functionName}: ${error.message}`);
    this.name = 'DatabaseCallFailed';
    this.functionName = functionName;
    this.code = error.code === '' ? undefined : error.code;
  }
}

function raise(name: string, error: RpcError): never {
  if (error.code === RAISED_BY_THE_FUNCTION) throw new WriteRefusedByDatabase(error.message);
  throw new DatabaseCallFailed(name, error);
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
