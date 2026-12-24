import { clerkApi, clerkRows, gardenClerkSecret, staffClerkSecret } from './clerk-http.mjs';
import { readEnv } from './env.mjs';
import { persistStaffRole, readStaffRoles } from './persist.mjs';
import {
  clerkRoleForDashboard,
  clerkRoleName,
  dashboardRoleFromClerk,
  storedRoleFromMembership,
} from './roles.mjs';

const CLERK_ROLES_URL = 'https://dashboard.clerk.com/~/organizations-settings/roles';

/**
 * Reports Clerk staff sign-in facts for the admin dashboard. The secret key is never returned.
 *
 * @returns Connection facts for the admin dashboard
 */
export function clerkConnection() {
  const secret = staffClerkSecret();
  const publishable = readEnv('CLERK_PUBLISHABLE_KEY');
  return {
    connected: true,
    live: Boolean(secret && publishable),
    publishableKey: publishable,
    frontendApi: clerkFrontendApi(publishable),
    rolesUrl: CLERK_ROLES_URL,
  };
}

function clerkFrontendApi(publishable) {
  const parts = publishable.split('_');
  if (parts.length < 3 || parts[2] === '') return '';
  try {
    return Buffer.from(parts[2], 'base64').toString('utf8').replace(/\$+$/u, '');
  } catch {
    return '';
  }
}

/**
 * Lists origins Clerk may issue an admin dashboard session for.
 *
 * @returns Local origins, plus hosted Vercel origins when those names are set
 */
function clerkAuthorizedParties() {
  const parties = [
    'http://127.0.0.1:4177',
    'http://localhost:4177',
    'https://admin.yudaelabs.com',
  ];
  for (const host of hostedDashboardHosts()) {
    parties.push(`https://${host}`);
  }
  return parties;
}

function hostedDashboardHosts() {
  const hosts = [];
  for (const value of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const host = hostedHost(value);
    if (host !== '' && !hosts.includes(host)) hosts.push(host);
  }
  return hosts;
}

function hostedHost(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (raw === '') return '';
  return raw.replace(/^https?:\/\//u, '').replace(/\/$/u, '');
}

/**
 * Turns a Clerk organization role into a Trellis dashboard role.
 *
 * @param orgRole - Clerk role such as org:support or support
 * @param storedRole - Dashboard role saved for this staff account
 * @returns A known staff role, or an empty string
 */
export function staffRoleFromClerk(orgRole, storedRole) {
  return dashboardRoleFromClerk(orgRole, storedRole);
}

/**
 * Verifies a Clerk session token and returns the staff identity. Needs Clerk keys.
 *
 * @param request - Incoming Node request
 * @returns Staff identity, or an error
 */
export async function clerkStaffFrom(request) {
  const connection = clerkConnection();
  if (!connection.live) {
    return { error: 'That sign-in could not be completed.', status: 503 };
  }
  const token = bearerToken(request);
  if (token === '') return { error: 'Clerk session token is missing.', status: 401 };
  if (await gardenTokenAccepted(token)) {
    return { error: 'A gardener session cannot open the admin dashboard.', status: 403 };
  }
  try {
    return await verifyClerkToken(token);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Clerk could not verify that session.',
      status: 401,
    };
  }
}

/**
 * Rebuilds a staff identity from a stored Clerk session id.
 *
 * @param sessionId - Clerk session id
 * @returns Staff identity, or undefined when the session is gone
 */
export async function clerkStaffFromSession(sessionId) {
  if (!clerkConnection().live || sessionId === '') return undefined;
  try {
    const { createClerkClient } = await import('@clerk/backend');
    const clerk = staffClient(createClerkClient);
    const session = await clerk.sessions.getSession(sessionId);
    if (session.status !== 'active') return undefined;
    return identityForUser(clerk, session.userId, session.lastActiveOrganizationId);
  } catch {
    return undefined;
  }
}

async function gardenTokenAccepted(token) {
  const secret = gardenClerkSecret();
  const publishable = readEnv('CLERK_GARDEN_PUBLISHABLE_KEY');
  if (secret === '' || publishable === '') return false;
  try {
    const { createClerkClient } = await import('@clerk/backend');
    const clerk = createClerkClient({ secretKey: secret, publishableKey: publishable });
    const fake = new Request('http://127.0.0.1/api/clerk/session', {
      headers: { authorization: `Bearer ${token}` },
    });
    const state = await clerk.authenticateRequest(fake, {
      secretKey: secret,
      publishableKey: publishable,
    });
    return state.isAuthenticated;
  } catch {
    return false;
  }
}

function bearerToken(request) {
  const header = request.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

async function verifyClerkToken(token) {
  const { createClerkClient } = await import('@clerk/backend');
  const clerk = staffClient(createClerkClient);
  const fake = new Request('http://127.0.0.1/api/clerk/session', {
    headers: { authorization: `Bearer ${token}` },
  });
  const state = await authenticateStaffRequest(clerk, fake);
  if (!state.isAuthenticated) return { error: 'Clerk did not accept that session.', status: 401 };
  const auth = state.toAuth();
  const identity = await identityForUser(clerk, auth.userId, auth.orgId, auth.orgRole);
  if (identity.error) return identity;
  return { ...identity, sessionId: auth.sessionId };
}

async function authenticateStaffRequest(clerk, fake) {
  const options = {
    secretKey: staffClerkSecret(),
    publishableKey: readEnv('CLERK_PUBLISHABLE_KEY'),
    authorizedParties: clerkAuthorizedParties(),
  };
  const state = await clerk.authenticateRequest(fake, options);
  if (state.isAuthenticated) return state;
  if (state.reason !== 'token-invalid-authorized-parties') return state;
  return clerk.authenticateRequest(fake, {
    secretKey: staffClerkSecret(),
    publishableKey: readEnv('CLERK_PUBLISHABLE_KEY'),
  });
}

function staffClient(createClerkClient) {
  return createClerkClient({
    secretKey: staffClerkSecret(),
    publishableKey: readEnv('CLERK_PUBLISHABLE_KEY'),
  });
}

async function identityForUser(clerk, userId, orgId, orgRole) {
  const membership = await membershipFor(userId, orgId);
  const stored = (await readStaffRoles())[userId] || storedRoleFromMembership(membership);
  const role = staffRoleFromClerk(orgRole ?? membership?.role, stored);
  if (role === '') {
    return { error: 'This Clerk account has no Trellis staff role.', status: 403 };
  }
  const user = await clerk.users.getUser(userId);
  const email = user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? '';
  return {
    id: userId,
    name: [user.firstName, user.lastName].filter(Boolean).join(' ') || email || userId,
    email,
    role,
    orgId: membership?.organization?.id ?? orgId ?? '',
  };
}

async function membershipFor(userId, orgId) {
  const organizationId = orgId || (await staffOrganizationId());
  if (organizationId === '') return undefined;
  const payload = await clerkApi(
    staffClerkSecret(),
    `/organizations/${organizationId}/memberships?limit=100`,
  );
  return clerkRows(payload).find((row) => row.public_user_data?.user_id === userId);
}

/**
 * Finds the Admin Dashboard Clerk organization id.
 *
 * @returns Organization id, or an empty string
 */
export async function staffOrganizationId() {
  const explicit = readEnv('CLERK_ADMIN_ORG_ID');
  if (explicit !== '') return explicit;
  if (staffClerkSecret() === '') return '';
  const payload = await clerkApi(staffClerkSecret(), '/organizations?limit=20');
  const rows = clerkRows(payload);
  const named = rows.find((row) => /staff|admin/iu.test(`${row.name} ${row.slug}`));
  return named?.id ?? rows[0]?.id ?? '';
}

/**
 * Lists staff memberships from the Admin Dashboard Clerk organization.
 *
 * @returns Staff rows with dashboard roles
 */
export async function listClerkStaff() {
  const organizationId = await staffOrganizationId();
  if (organizationId === '') return [];
  const stored = await readStaffRoles();
  const payload = await clerkApi(
    staffClerkSecret(),
    `/organizations/${organizationId}/memberships?limit=100`,
  );
  return clerkRows(payload).map((row) => staffFromMembership(row, stored));
}

function staffFromMembership(row, stored) {
  const user = row.public_user_data ?? {};
  const id = user.user_id ?? '';
  const email = user.identifier ?? '';
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || email || id;
  const role = dashboardRoleFromClerk(row.role, stored[id] || storedRoleFromMembership(row));
  return { id, name, email, role, clerkRole: clerkRoleName(row.role) };
}

/**
 * Writes a dashboard role to the Admin Dashboard Clerk organization.
 *
 * @param change - Staff id, dashboard role, and acting admin
 * @returns Updated staff row, or an error
 */
export async function writeClerkStaffRole(change) {
  const organizationId = await staffOrganizationId();
  if (organizationId === '') {
    return { error: 'The Admin Dashboard Clerk organization was not found.', status: 503 };
  }
  const available = await availableClerkRoles();
  const clerkRole = clerkRoleForDashboard(change.role, available);
  await clerkApi(
    staffClerkSecret(),
    `/organizations/${organizationId}/memberships/${change.staffId}`,
    {
      method: 'PATCH',
      body: {
        role: clerkRole,
      },
    },
  );
  await clerkApi(
    staffClerkSecret(),
    `/organizations/${organizationId}/memberships/${change.staffId}/metadata`,
    {
      method: 'PATCH',
      body: { public_metadata: { dashboardRole: change.role } },
    },
  );
  await persistStaffRole(change.staffId, change.role);
  const staff = (await listClerkStaff()).find((row) => row.id === change.staffId);
  return { staff: staff ?? { id: change.staffId, role: change.role } };
}

async function availableClerkRoles() {
  try {
    const payload = await clerkApi(staffClerkSecret(), '/organization_roles?limit=50');
    return clerkRows(payload).map((row) => clerkRoleName(row.key ?? row.name));
  } catch {
    return ['admin', 'member'];
  }
}
