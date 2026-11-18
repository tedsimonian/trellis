import { err, ok, type Result } from '@trellis/domain';
import { z } from 'zod';

import { readCaller, reasonOf } from '../caller.js';
import { readOne, type EngineClient } from '../supabase.js';

import type { SignInIdentityRemovalSteps } from './remove.js';

const ALREADY_GONE = 404;

const SOFT_DELETE = false;

const profileRowSchema = z.object({ id: z.uuid() });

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
    return err(reasonOf(thrown));
  }
}

/**
 * Hard-deletes the gardener's sign-in identity, because Supabase can bring a soft-deleted one back.
 */
async function deleteSignInIdentity(
  client: EngineClient,
  profileId: string,
): Promise<Result<void, string>> {
  try {
    const answer = await client.auth.admin.deleteUser(profileId, SOFT_DELETE);
    if (answer.error === null) return ok(undefined);
    return answer.error.status === ALREADY_GONE ? ok(undefined) : err(answer.error.message);
  } catch (thrown: unknown) {
    return err(reasonOf(thrown));
  }
}

export function signInIdentitySteps(client: EngineClient): SignInIdentityRemovalSteps {
  return {
    readCaller: async (token: string) => readCaller(client, token),
    accountIsStillHere: async (profileId: string) => accountIsStillHere(client, profileId),
    deleteSignInIdentity: async (profileId: string) => deleteSignInIdentity(client, profileId),
  };
}
