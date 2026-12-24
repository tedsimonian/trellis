import { createClerkClient, verifyToken } from '@clerk/backend';
import { z } from 'zod';

import type { ApiEnv } from './env.js';

const verifiedTokenSchema = z.object({
  data: z.object({ sub: z.string().min(1) }).optional(),
  errors: z.array(z.unknown()).optional(),
});

export interface ClerkIdentity {
  readonly clerkUserId: string;
}

function identityFrom(verified: unknown): ClerkIdentity | null {
  const parsed = verifiedTokenSchema.safeParse(verified);
  if (!parsed.success || parsed.data.errors !== undefined) return null;
  return clerkIdentity(parsed.data.data?.sub);
}

function clerkIdentity(clerkUserId: string | undefined): ClerkIdentity | null {
  return clerkUserId === undefined ? null : { clerkUserId };
}

export async function clerkUserFromToken(
  env: ApiEnv,
  token: string,
): Promise<ClerkIdentity | null> {
  try {
    return identityFrom(await verifyToken(token, { secretKey: env.CLERK_GARDEN_SECRET_KEY }));
  } catch {
    return null;
  }
}

export async function deleteClerkUser(env: ApiEnv, clerkUserId: string): Promise<void> {
  const clerk = createClerkClient({
    secretKey: env.CLERK_GARDEN_SECRET_KEY,
    publishableKey: env.CLERK_GARDEN_PUBLISHABLE_KEY,
  });
  await clerk.users.deleteUser(clerkUserId);
}
