import { createClerkClient, verifyToken } from '@clerk/backend';
import { trellisRoleFrom } from '@trellis/garden';
import { z } from 'zod';

import type { ApiEnv } from './env.js';

const verifiedTokenSchema = z.object({
  data: z.object({ sub: z.string().min(1) }).optional(),
  errors: z.array(z.unknown()).optional(),
});

export interface ClerkIdentity {
  readonly clerkUserId: string;
  readonly trellisRole: string | null;
}

function identityFrom(verified: unknown): ClerkIdentity | null {
  const parsed = verifiedTokenSchema.safeParse(verified);
  if (!parsed.success || parsed.data.errors !== undefined) return null;
  return clerkIdentity(parsed.data.data?.sub);
}

function clerkIdentity(clerkUserId: string | undefined): ClerkIdentity | null {
  return clerkUserId === undefined ? null : { clerkUserId, trellisRole: null };
}

function gardenClerk(env: ApiEnv) {
  return createClerkClient({
    secretKey: env.CLERK_GARDEN_SECRET_KEY,
    publishableKey: env.CLERK_GARDEN_PUBLISHABLE_KEY,
  });
}

function metadataRecord(metadata: unknown): Record<string, unknown> | null {
  if (typeof metadata !== 'object' || metadata === null) return null;
  return metadata as Record<string, unknown>;
}

function roleFromList(roles: unknown): string | null {
  if (!Array.isArray(roles)) return null;
  for (const role of roles) {
    const found = trellisRoleFrom(role);
    if (found !== null) return found;
  }
  return null;
}

function roleFromMetadata(metadata: unknown): string | null {
  const record = metadataRecord(metadata);
  if (record === null) return null;
  return (
    trellisRoleFrom(record['role']) ??
    trellisRoleFrom(record['trellis_role']) ??
    roleFromList(record['roles'])
  );
}

async function withTrellisRole(env: ApiEnv, identity: ClerkIdentity): Promise<ClerkIdentity> {
  const user = await gardenClerk(env).users.getUser(identity.clerkUserId);
  return { clerkUserId: identity.clerkUserId, trellisRole: roleFromMetadata(user.publicMetadata) };
}

export async function clerkUserFromToken(
  env: ApiEnv,
  token: string,
): Promise<ClerkIdentity | null> {
  try {
    const identity = identityFrom(
      await verifyToken(token, { secretKey: env.CLERK_GARDEN_SECRET_KEY }),
    );
    if (identity === null) return null;
    return await withTrellisRole(env, identity);
  } catch {
    return null;
  }
}

export async function deleteClerkUser(env: ApiEnv, clerkUserId: string): Promise<void> {
  await gardenClerk(env).users.deleteUser(clerkUserId);
}
