const ROLE_PERMISSIONS = {
  viewer: ['metrics.read'],
  support: ['metrics.read', 'users.read', 'users.note', 'credits.grant.capped'],
  billing: ['metrics.read', 'users.read', 'users.note', 'credits.grant', 'payments.fix'],
  operator: [
    'metrics.read',
    'users.read',
    'users.note',
    'credits.grant',
    'payments.fix',
    'flags.write',
    'audit.read',
  ],
  admin: [
    'metrics.read',
    'users.read',
    'users.note',
    'credits.grant',
    'payments.fix',
    'flags.write',
    'roles.write',
    'audit.read',
  ],
};

const ROLE_NAMES = ['viewer', 'support', 'billing', 'operator', 'admin'];

/**
 * Lists the permission names a staff role holds.
 *
 * @param role - Staff role name
 * @returns Permission names for that role, or an empty list when the role is unknown
 */
export function permissionsFor(role) {
  return ROLE_PERMISSIONS[role] ?? [];
}

/**
 * Says whether a staff role may perform one named permission.
 *
 * @param role - Staff role name
 * @param permission - Permission name
 * @returns True when the role holds the permission
 */
export function roleMay(role, permission) {
  return permissionsFor(role).includes(permission);
}

/**
 * Says whether a string is one of the staff roles this dashboard knows.
 *
 * @param role - Candidate role name
 * @returns True when the role is known
 */
export function isStaffRole(role) {
  return ROLE_NAMES.includes(role);
}

export { ROLE_NAMES, ROLE_PERMISSIONS };
