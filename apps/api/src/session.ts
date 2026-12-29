import { z } from 'zod';

import type { ApiEnv } from './env.js';

const USER_PATH = '/auth/v1/user';
const DELETE_USER_PATH = '/auth/v1/admin/users/';
const USER_GONE = 'user_not_found';
const HTTP_NOT_FOUND = 404;

const userSchema = z.object({
  id: z.uuid(),
});

const refusalSchema = z.object({ error_code: z.string() });

const claimsSchema = z.object({ sub: z.uuid() });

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
    return await identityIn(await askAuthUser(env, token));
  } catch {
    return null;
  }
}

/**
 * Reads whose account a deletion request names. A repeat request carries a token whose user is
 * already gone, and Auth says so only after it has checked the token's signature. That is why the
 * id inside the token can then be trusted.
 *
 * @returns The Auth user id, or null when the token is refused
 */
export async function deletedOrLiveAuthUser(
  env: ApiEnv,
  token: string,
): Promise<AuthIdentity | null> {
  const response = await askAuthUser(env, token);
  if (response.ok) return identityIn(response);
  const refusal = refusalSchema.safeParse(await response.json());
  return refusal.data?.error_code === USER_GONE ? subjectOf(token) : null;
}

function askAuthUser(env: ApiEnv, token: string): Promise<Response> {
  return fetch(`${trimSlash(env.SUPABASE_URL)}${USER_PATH}`, {
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      authorization: `Bearer ${token}`,
    },
  });
}

async function identityIn(response: Response): Promise<AuthIdentity | null> {
  if (!response.ok) return null;
  const parsed = userSchema.safeParse(await response.json());
  return parsed.success ? { authUserId: parsed.data.id } : null;
}

function subjectOf(token: string): AuthIdentity | null {
  const payload = Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8');
  const claims = claimsSchema.safeParse(JSON.parse(payload));
  return claims.success ? { authUserId: claims.data.sub } : null;
}

/**
 * Deletes the Supabase Auth user after the garden rows are gone. A user that is already gone counts
 * as deleted.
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
  if (!response.ok && response.status !== HTTP_NOT_FOUND) {
    throw new Error('The sign-in identity could not be deleted.');
  }
}

function trimSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}
