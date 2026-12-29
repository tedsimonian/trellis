import { readEnv } from './env.mjs';
import { persistStaffRole, readStaffRoles } from './persist.mjs';
import { isStaffRole } from './permissions.mjs';

/**
 * Reports whether staff sign-in can talk to Supabase Auth. No key is returned.
 *
 * @returns Connection facts for the admin dashboard
 */
export function staffAuthConnection() {
  const url = readEnv('SUPABASE_URL');
  const publishable = readEnv('SUPABASE_PUBLISHABLE_KEY');
  return {
    connected: true,
    live: url !== '' && publishable !== '',
    supabaseUrl: url,
    publishableKey: publishable,
  };
}

/**
 * Verifies a Supabase access token and returns the staff identity. A gardener
 * session with no staff role cannot open the dashboard.
 *
 * @param request - Incoming Node request
 * @returns Staff identity, or an error
 */
export async function staffFromRequest(request) {
  const connection = staffAuthConnection();
  if (!connection.live) {
    return { error: 'That sign-in could not be completed.', status: 503 };
  }
  const token = bearerToken(request);
  if (token === '') return { error: 'A staff session is missing.', status: 401 };
  const user = await supabaseUser(connection, token);
  if (user === undefined) return { error: 'That session was refused.', status: 401 };
  return identityForUser(user);
}

/**
 * Gives a signed-in actor the role held now, so a removed role or a session opened by an earlier
 * sign-in stops working. Sample staff pass through only when Supabase sign-in is not live.
 *
 * @param actor - Actor read from the session, or undefined
 * @returns Actor with the current role, or undefined when no role is held
 */
export async function withCurrentRole(actor) {
  if (actor === undefined || !staffAuthConnection().live) return actor;
  const role = (await readStaffRoles())[actor.id];
  return isStaffRole(role) ? { ...actor, role } : undefined;
}

/**
 * Lists staff accounts that already hold a dashboard role.
 *
 * @returns Staff rows
 */
export async function listStaffAccounts() {
  const roles = await readStaffRoles();
  const users = await listAuthUsers();
  return Object.entries(roles)
    .filter(([, role]) => isStaffRole(role))
    .map(([id, role]) => staffRow(id, role, users[id]));
}

/**
 * Writes a dashboard role for an existing staff account.
 *
 * @param change - Staff id and dashboard role
 * @returns Updated staff row, or an error
 */
export async function writeStaffRole(change) {
  if (!isStaffRole(change.role)) return { error: 'That role is not recognised.', status: 400 };
  await persistStaffRole(change.staffId, change.role);
  const staff = (await listStaffAccounts()).find((row) => row.id === change.staffId);
  return { staff: staff ?? { id: change.staffId, role: change.role } };
}

async function identityForUser(user) {
  const roles = await readStaffRoles();
  const role = roles[user.id] ?? '';
  if (!isStaffRole(role)) {
    return { error: 'That staff account does not exist.', status: 403 };
  }
  const email = user.email ?? '';
  const name = userName(user) || email || user.id;
  return { id: user.id, name, email, role };
}

function staffRow(id, role, user) {
  const email = user?.email ?? '';
  return {
    id,
    name: userName(user) || email || id,
    email,
    role,
  };
}

function userName(user) {
  if (user === undefined) return '';
  const meta = user.user_metadata ?? {};
  return [meta.full_name, meta.name, user.email].find((value) => typeof value === 'string' && value !== '') ?? '';
}

function bearerToken(request) {
  const header = request.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

async function supabaseUser(connection, token) {
  const response = await fetch(`${trimSlash(connection.supabaseUrl)}/auth/v1/user`, {
    headers: {
      apikey: connection.publishableKey,
      authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) return undefined;
  return response.json().catch(() => undefined);
}

async function listAuthUsers() {
  const url = readEnv('SUPABASE_URL');
  const secret = readEnv('SUPABASE_SECRET_KEY');
  if (url === '' || secret === '') return {};
  const response = await fetch(`${trimSlash(url)}/auth/v1/admin/users?page=1&per_page=200`, {
    headers: { apikey: secret, authorization: `Bearer ${secret}` },
  });
  if (!response.ok) return {};
  const payload = await response.json().catch(() => ({}));
  const users = Array.isArray(payload.users) ? payload.users : [];
  const byId = {};
  for (const user of users) {
    byId[user.id] = user;
  }
  return byId;
}

function trimSlash(url) {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}
