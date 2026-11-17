import { z } from 'zod';

// Supabase owns auth.users, so removing a sign-in identity needs its admin API and the secret key, which never ships in the app bundle.

export const IDENTITY_ROUTE = '/api/identity';

export const IDENTITY_METHOD = 'DELETE';

export const identityAnswerSchema = z.union([
  z.object({ deleted: z.literal(true) }),
  z.object({ deleted: z.literal(false), reason: z.string() }),
]);

export type IdentityAnswer = z.infer<typeof identityAnswerSchema>;

const TRAILING_SLASHES = /\/+$/u;

export interface IdentityDeletionRequest {
  readonly url: string;
  readonly method: typeof IDENTITY_METHOD;
  readonly headers: Readonly<Record<string, string>>;
}

/**
 * Builds the request asking the engine to remove the caller's sign-in identity. It goes through the
 * engine because Supabase owns `auth.users`, so removal needs its admin API and the secret key,
 * which never ships in the app bundle.
 */
export function identityDeletionRequest(engine: string, token: string): IdentityDeletionRequest {
  return {
    url: `${engine.replace(TRAILING_SLASHES, '')}${IDENTITY_ROUTE}`,
    method: IDENTITY_METHOD,
    headers: { authorization: `Bearer ${token}` },
  };
}

/**
 * Parses a body, reading one that is not JSON as no answer rather than an exception: a gateway or
 * proxy can answer HTML where JSON was expected.
 */
function jsonOrNull(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

export function identityAnswerIn(status: number, body: string): IdentityAnswer {
  const answer = identityAnswerSchema.safeParse(jsonOrNull(body));
  if (answer.success) return answer.data;
  return { deleted: false, reason: `The engine answered ${String(status)}.` };
}
