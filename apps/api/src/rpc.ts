import type { SupabaseClient } from '@supabase/supabase-js';

function raise(name: string, message: string): never {
  throw new Error(`${name}: ${message}`);
}

export async function rpc<T>(
  client: SupabaseClient,
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  const response: { data: unknown; error: { message: string } | null } = await client.rpc(
    name,
    args,
  );
  if (response.error !== null) raise(name, response.error.message);
  return response.data as T;
}
