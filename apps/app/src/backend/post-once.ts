import type { Database } from '@trellis/db/database';
import type { PostgrestError } from '@supabase/supabase-js';

import { supabase } from './supabase';
import { WRITE_TIMEOUT_MS } from './timeouts';

export interface RpcAnswer {
  readonly error: { readonly message: string } | null;
}

export interface MintingRpcAnswer extends RpcAnswer {
  readonly data: unknown;
}

/**
 * Sends one RPC a single time under the write timeout and never retries it. A write that does not
 * land stays owed, and the next sync pass sends it again; a garden, space, container or planting
 * retried after a timeout gives the gardener two beds.
 */
export async function postOnce<Name extends keyof Database['public']['Functions']>(
  fn: Name,
  args: Database['public']['Functions'][Name]['Args'],
): Promise<MintingRpcAnswer & { readonly error: PostgrestError | null }> {
  const { data, error } = await supabase
    .rpc(fn, args)
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { data, error };
}
