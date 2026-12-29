import { z } from 'zod';

import type { ApiDependencies } from './dependencies.js';
import type { ApiEnv } from './env.js';

const USER_PATH = '/auth/v1/user';
const DELETE_USER_PATH = '/auth/v1/admin/users/';
const SERVER_FAILURE = 500;

const userSchema = z.object({
  id: z.uuid(),
});

export interface AuthIdentity {
  readonly authUserId: string;
}

/**
 * Asks Supabase Auth who holds this access token. Auth being down is reported, because every
 * gardener is refused until it is back.
 *
 * @returns The Auth user id, or null when the token is missing or refused
 */
export async function authUserFromToken(
  { env, crashes }: Pick<ApiDependencies, 'env' | 'crashes'>,
  token: string,
): Promise<AuthIdentity | null> {
  try {
    return await askAuth(env, token);
  } catch (error) {
    await crashes.report(error);
    return null;
  }
}

async function askAuth(env: ApiEnv, token: string): Promise<AuthIdentity | null> {
  const response = await fetch(`${trimSlash(env.SUPABASE_URL)}${USER_PATH}`, {
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      authorization: `Bearer ${token}`,
    },
  });
  if (response.status >= SERVER_FAILURE) throw new Error('Supabase Auth is not answering.');
  if (!response.ok) return null;
  const parsed = userSchema.safeParse(await response.json());
  return parsed.success ? { authUserId: parsed.data.id } : null;
}

/**
 * Deletes the Supabase Auth user after the garden rows are gone.
 */
export async function deleteAuthUser(env: ApiEnv, authUserId: string): Promise<void> {
  const response = await fetch(
    `${trimSlash(env.SUPABASE_URL)}${DELETE_USER_PATH}${encodeURIComponent(authUserId)}`,
    {
      method: 'DELETE',
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
      },
    },
  );
  if (!response.ok) {
    throw new Error('The sign-in identity could not be deleted.');
  }
}

function trimSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}
