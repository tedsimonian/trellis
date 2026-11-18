import { err, ok, type Result } from '@trellis/domain';

import type { EngineClient } from './supabase.js';

const UNKNOWN_REASON = 'The platform answered with something I do not recognise.';

export function reasonOf(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : UNKNOWN_REASON;
}

export async function readCaller(
  client: EngineClient,
  token: string,
): Promise<Result<string, string>> {
  try {
    const answer = await client.auth.getUser(token);
    if (answer.error !== null) return err(answer.error.message);
    return ok(answer.data.user.id);
  } catch (thrown: unknown) {
    return err(reasonOf(thrown));
  }
}
