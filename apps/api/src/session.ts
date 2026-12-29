import { z } from 'zod';

import type { ApiEnv } from './env.js';

const USER_PATH = '/auth/v1/user';
const DELETE_USER_PATH = '/auth/v1/admin/users/';

const userSchema = z.object({
  id: z.uuid(),
});

export interface AuthIdentity {
  readonly authUserId: string;
}

/**
 * Asks Supabase Auth who holds this access token.
 *
 * @returns The Auth user id, or null when the token is missing or refused
 */
export async function authUserFromToken(env: ApiEnv, token: string): Promise<AuthIdentity | null> {
  try {
    const response = await fetch(`${trimSlash(env.SUPABASE_URL)}${USER_PATH}`, {
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) return null;
    const parsed = userSchema.safeParse(await response.json());
    if (!parsed.success) return null;
    return { authUserId: parsed.data.id };
  } catch {
    return null;
  }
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
