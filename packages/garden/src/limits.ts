export const FREE_SPACE_LIMIT = 1;

export const FREE_PLANT_LIMIT = 10;

export const FREE_PLAN = 'free';

const TRELLIS_FRIENDS_AND_FAMILY = 'friends_and_family';

const TRELLIS_SUPER_ADMIN = 'super_admin';

export interface AccountLimits {
  readonly plants: number | null;
  readonly spaces: number | null;
  readonly credits: number | null;
  readonly other: Readonly<Record<string, number | null>>;
}

/**
 * Reads a Clerk role name into a Trellis garden role. Friends and family and a
 * super admin are the only roles this mapping keeps.
 *
 * @param raw - Role text from Clerk metadata or a claim
 * @returns A known Trellis role, or null when the text names neither role
 */
export function trellisRoleFrom(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalised = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/gu, '_');
  if (normalised === TRELLIS_FRIENDS_AND_FAMILY) return TRELLIS_FRIENDS_AND_FAMILY;
  if (normalised === TRELLIS_SUPER_ADMIN) return TRELLIS_SUPER_ADMIN;
  return null;
}

/**
 * Says whether a Trellis role lifts plant and space ceilings. Super admin extra
 * access stays undefined until it is named.
 *
 * @param role - Stored Trellis role, or null for a signed-up account
 * @returns True when the role holds unlimited garden spaces and plants
 */
export function roleHasUnlimitedGarden(role: string | null): boolean {
  return role === TRELLIS_FRIENDS_AND_FAMILY;
}

/**
 * Says whether a stored plant or space count has reached the account ceiling.
 * A null ceiling is unlimited.
 *
 * @param held - How many the garden already holds
 * @param limit - Account ceiling, or null when unlimited
 * @returns True when another write would pass the ceiling
 */
export function atCeiling(held: number, limit: number | null): boolean {
  return limit !== null && held >= limit;
}
