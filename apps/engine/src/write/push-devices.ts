import { send } from '@trellis/db/postgrest';

import type { EngineClient } from '../supabase.js';

export async function forgetDeadTokens(
  client: EngineClient,
  tokens: readonly string[],
): Promise<void> {
  if (tokens.length === 0) return;
  await send('push_devices', () =>
    client
      .from('push_devices')
      .delete()
      .in('token', [...tokens]),
  );
}
