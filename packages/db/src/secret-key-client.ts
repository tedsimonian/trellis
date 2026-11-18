import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.js';

export type SecretKeyClient = SupabaseClient<Database>;

/**
 * Builds a client that holds the project's secret key, so it reads and writes past row level
 * security. It keeps no session and refreshes no token, because a secret key has neither.
 */
export function createSecretKeyClient(url: string, secretKey: string): SecretKeyClient {
  return createClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
