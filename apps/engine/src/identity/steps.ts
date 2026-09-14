import { err, ok, type Result } from '@trellis/domain';
import { z } from 'zod';

import { createEngineClient, readOne, type EngineClient } from '../supabase.js';

import type { IdentityRemovalSteps } from './remove.js';

const UNKNOWN_REASON = 'The platform answered with something I do not recognise.';

// Supabase answers 404 when the identity is already gone.
const ALREADY_GONE = 404;

// A soft-deleted identity is a row Supabase can bring back, so this asks for a hard delete.
const SOFT_DELETE = false;

const profileRowSchema = z.object({ id: z.uuid() });

export function reasonFor(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : UNKNOWN_REASON;
}

async function readCaller(client: EngineClient, token: string): Promise<Result<string, string>> {
  try {
    const answer = await client.auth.getUser(token);
    if (answer.error !== null) return err(answer.error.message);
    return ok(answer.data.user.id);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

async function accountIsStillHere(
  client: EngineClient,
  profileId: string,
): Promise<Result<boolean, string>> {
  try {
    const row = await readOne(
      'profiles',
      () => client.from('profiles').select('id').eq('id', profileId).limit(1),
      profileRowSchema,
    );
    return ok(row !== null);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

// Supabase deletes a sign-in identity only for a caller holding the project's secret key.
async function deleteIdentity(
  client: EngineClient,
  profileId: string,
): Promise<Result<void, string>> {
  try {
    const answer = await client.auth.admin.deleteUser(profileId, SOFT_DELETE);
    if (answer.error === null) return ok(undefined);
    return answer.error.status === ALREADY_GONE ? ok(undefined) : err(answer.error.message);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

export function identitySteps(client: EngineClient = createEngineClient()): IdentityRemovalSteps {
  return {
    readCaller: async (token: string) => readCaller(client, token),
    accountIsStillHere: async (profileId: string) => accountIsStillHere(client, profileId),
    deleteIdentity: async (profileId: string) => deleteIdentity(client, profileId),
  };
}
