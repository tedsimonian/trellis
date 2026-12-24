import { isStaffRole } from './permissions.mjs';

const CLERK_ADMIN = 'admin';
const CLERK_MEMBER = 'member';

/**
 * Turns a Clerk organization role into a dashboard role. Custom staff roles
 * pass through. Until those roles exist, Admin maps to admin and Member maps
 * to viewer unless a stored dashboard role is already on the membership.
 *
 * @param orgRole - Clerk role such as org:admin or org:support
 * @param storedRole - Dashboard role saved on the membership, if any
 * @returns A known dashboard role, or an empty string
 */
export function dashboardRoleFromClerk(orgRole, storedRole) {
  const raw = clerkRoleName(orgRole);
  if (isStaffRole(raw)) return raw;
  if (isStaffRole(storedRole)) {
    if (raw === CLERK_ADMIN) return storedRole;
    if (raw === CLERK_MEMBER && storedRole !== 'admin') return storedRole;
  }
  if (raw === CLERK_ADMIN) return 'admin';
  if (raw === CLERK_MEMBER) return 'viewer';
  return '';
}

/**
 * Picks the Clerk organization role to write for a dashboard role. Custom
 * roles are used when the Admin Dashboard organization already has them.
 *
 * @param dashboardRole - One of the five dashboard roles
 * @param available - Clerk role names without the org: prefix
 * @returns Clerk role key such as org:admin
 */
export function clerkRoleForDashboard(dashboardRole, available) {
  if (available.includes(dashboardRole)) return `org:${dashboardRole}`;
  return dashboardRole === 'admin' ? 'org:admin' : 'org:member';
}

/**
 * Strips the org: prefix from a Clerk role.
 *
 * @param orgRole - Clerk role value
 * @returns Lowercase role name
 */
export function clerkRoleName(orgRole) {
  return String(orgRole ?? '')
    .trim()
    .toLowerCase()
    .replace(/^org:/u, '');
}

/**
 * Reads a stored dashboard role from Clerk membership metadata.
 *
 * @param membership - Clerk membership row
 * @returns Stored role, or an empty string
 */
export function storedRoleFromMembership(membership) {
  const stored = membership?.public_metadata?.dashboardRole;
  return typeof stored === 'string' ? stored : '';
}
