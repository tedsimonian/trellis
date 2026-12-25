import { createHash, randomBytes } from 'node:crypto';

import { readEnv } from './env.mjs';

const SECRET_KEY_PREFIX = 'sb_secret_';
const AUDIT_EVENT = 'admin_dashboard_audit';
const NOTE_EVENT = 'admin_dashboard_note';
const SESSION_EVENT = 'admin_dashboard_session';
const ROLE_EVENT = 'admin_dashboard_role';

/**
 * Reports whether the hosted store credentials are present. No secret is returned.
 *
 * @returns True when Supabase can be called
 */
export function gardenStoreConnected() {
  return storeCredentials() !== null;
}

function storeCredentials() {
  const url = readEnv('SUPABASE_URL');
  const secretKey = readEnv('SUPABASE_SECRET_KEY');
  if (url === '' || !secretKey.startsWith(SECRET_KEY_PREFIX)) return null;
  return { url, secretKey };
}

function posthogCaptureReady() {
  return readEnv('POSTHOG_KEY') !== '' && readEnv('POSTHOG_HOST') !== '';
}

function posthogQueryReady() {
  return (
    readEnv('POSTHOG_PERSONAL_API_KEY') !== '' &&
    readEnv('POSTHOG_PROJECT_ID') !== '' &&
    posthogAppHost() !== ''
  );
}

function posthogAppHost() {
  const explicit = readEnv('POSTHOG_APP_HOST');
  if (explicit !== '') return explicit.replace(/\/$/u, '');
  const host = readEnv('POSTHOG_HOST');
  if (host === '') return '';
  return host.replace('.i.posthog.com', '.posthog.com').replace(/\/$/u, '');
}

/**
 * Hashes a session token before it is stored.
 *
 * @param token - Cookie token
 * @returns Hex digest
 */
export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Opens a random session token.
 *
 * @returns Session token
 */
export function newSessionToken() {
  return randomBytes(24).toString('hex');
}

async function supabase(path, options = {}) {
  const credentials = storeCredentials();
  if (credentials === null) return { ok: false, missing: true, payload: null };
  const headers = {
    apikey: credentials.secretKey,
    authorization: `Bearer ${credentials.secretKey}`,
    'content-type': 'application/json',
    ...(options.headers ?? {}),
  };
  const response = await fetch(`${credentials.url}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => null);
  return { ok: response.ok, missing: response.status === 404, status: response.status, payload };
}

async function tableReady(table) {
  const result = await supabase(`/rest/v1/${table}?select=*&limit=1`);
  return result.ok;
}

/**
 * Writes one staff session outside process memory.
 *
 * @param row - Token hash, staff id, and identity
 */
export async function persistSession(row) {
  if (await tableReady('admin_sessions')) {
    await supabase('/rest/v1/admin_sessions', {
      method: 'POST',
      headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
      body: row,
    });
    return;
  }
  await captureEvent(SESSION_EVENT, row);
}

/**
 * Reads a persisted staff session by token hash.
 *
 * @param tokenHash - Hashed cookie token
 * @returns Session row, or undefined
 */
export async function readSession(tokenHash) {
  if (await tableReady('admin_sessions')) {
    const result = await supabase(
      `/rest/v1/admin_sessions?token_hash=eq.${encodeURIComponent(tokenHash)}&select=*`,
    );
    return Array.isArray(result.payload) ? result.payload[0] : undefined;
  }
  const rows = await queryEvents(SESSION_EVENT);
  return rows.find((row) => row.token_hash === tokenHash && row.closed !== true);
}

/**
 * Closes a persisted staff session.
 *
 * @param tokenHash - Hashed cookie token
 */
export async function dropSession(tokenHash) {
  if (await tableReady('admin_sessions')) {
    await supabase(`/rest/v1/admin_sessions?token_hash=eq.${encodeURIComponent(tokenHash)}`, {
      method: 'DELETE',
      headers: { prefer: 'return=minimal' },
    });
    return;
  }
  await captureEvent(SESSION_EVENT, { token_hash: tokenHash, closed: true });
}

/**
 * Appends one audit row to the durable trail.
 *
 * @param row - Audit record
 */
export async function persistAudit(row) {
  if (await tableReady('admin_audit')) {
    await supabase('/rest/v1/admin_audit', {
      method: 'POST',
      headers: { prefer: 'return=minimal' },
      body: {
        id: row.id,
        actor_id: row.actorId,
        actor_name: row.actorName,
        action: row.action,
        target: row.target,
        before: row.before,
        after: row.after,
        reason: row.reason,
        at: row.at,
      },
    });
    return;
  }
  await captureEvent(AUDIT_EVENT, row);
}

/**
 * Reads the durable audit trail, newest first.
 *
 * @returns Audit rows
 */
export async function readAuditTrail() {
  if (await tableReady('admin_audit')) {
    const result = await supabase('/rest/v1/admin_audit?select=*&order=at.desc&limit=200');
    return (Array.isArray(result.payload) ? result.payload : []).map(auditFromTable);
  }
  return (await queryEvents(AUDIT_EVENT)).filter(completeAuditEvent).map(auditFromEvent);
}

function completeAuditEvent(row) {
  return typeof row.id === 'string' && typeof row.action === 'string' && typeof row.actorId === 'string';
}

function auditFromTable(row) {
  return {
    id: row.id,
    actorId: row.actor_id,
    actorName: row.actor_name,
    action: row.action,
    target: row.target,
    before: row.before ?? null,
    after: row.after ?? null,
    reason: row.reason,
    at: row.at,
  };
}

function auditFromEvent(row) {
  return {
    id: row.id,
    actorId: row.actorId,
    actorName: row.actorName,
    action: row.action,
    target: row.target,
    before: row.before ?? null,
    after: row.after ?? null,
    reason: row.reason,
    at: row.at,
  };
}

/**
 * Appends one support note.
 *
 * @param note - Note record
 */
export async function persistNote(note) {
  if (await tableReady('admin_notes')) {
    await supabase('/rest/v1/admin_notes', {
      method: 'POST',
      headers: { prefer: 'return=minimal' },
      body: {
        id: note.id,
        user_id: note.gardenerId,
        author_id: note.authorId,
        body: note.text,
        at: note.at,
      },
    });
    return;
  }
  await captureEvent(NOTE_EVENT, note);
}

/**
 * Reads support notes for one user.
 *
 * @param userId - User account id
 * @returns Notes newest first
 */
export async function readNotes(userId) {
  if (await tableReady('admin_notes')) {
    const result = await supabase(
      `/rest/v1/admin_notes?user_id=eq.${encodeURIComponent(userId)}&select=*&order=at.desc`,
    );
    return (Array.isArray(result.payload) ? result.payload : []).map((row) => ({
      id: row.id,
      gardenerId: row.user_id,
      authorId: row.author_id,
      text: row.body,
      at: row.at,
    }));
  }
  return (await queryEvents(NOTE_EVENT))
    .filter((row) => row.gardenerId === userId)
    .map(noteFromEvent);
}

function noteFromEvent(row) {
  return {
    id: row.id,
    gardenerId: row.gardenerId,
    authorId: row.authorId,
    text: row.text,
    at: row.at,
  };
}

/**
 * Stores the dashboard role chosen for one staff account.
 *
 * @param staffId - Clerk user id
 * @param role - Dashboard role
 */
export async function persistStaffRole(staffId, role) {
  if (await tableReady('admin_staff_roles')) {
    await supabase('/rest/v1/admin_staff_roles', {
      method: 'POST',
      headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
      body: { staff_id: staffId, role, updated_at: new Date().toISOString() },
    });
    return;
  }
  await captureEvent(ROLE_EVENT, { staffId, role, at: new Date().toISOString() });
}

/**
 * Reads stored dashboard roles keyed by staff id.
 *
 * @returns Role map
 */
export async function readStaffRoles() {
  const roles = {};
  if (await tableReady('admin_staff_roles')) {
    const result = await supabase('/rest/v1/admin_staff_roles?select=*');
    for (const row of Array.isArray(result.payload) ? result.payload : []) {
      roles[row.staff_id] = row.role;
    }
    return roles;
  }
  for (const row of await queryEvents(ROLE_EVENT)) {
    if (row.staffId && row.role && roles[row.staffId] === undefined) roles[row.staffId] = row.role;
  }
  return roles;
}

async function captureEvent(event, properties) {
  if (!posthogCaptureReady()) return;
  const host = readEnv('POSTHOG_HOST').replace(/\/$/u, '');
  await fetch(`${host}/i/v0/e/`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      api_key: readEnv('POSTHOG_KEY'),
      event,
      distinct_id: 'admin-dashboard',
      properties,
    }),
  }).catch(() => undefined);
}

async function queryEvents(event) {
  if (!posthogQueryReady()) return [];
  const host = posthogAppHost();
  const projectId = readEnv('POSTHOG_PROJECT_ID');
  const response = await fetch(`${host}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${readEnv('POSTHOG_PERSONAL_API_KEY')}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      refresh: 'force_blocking',
      query: {
        kind: 'HogQLQuery',
        query: `SELECT properties FROM events WHERE event = '${event}' ORDER BY timestamp DESC LIMIT 200`,
      },
    }),
  });
  if (!response.ok) return [];
  const payload = await response.json().catch(() => ({}));
  const rows = Array.isArray(payload.results) ? payload.results : [];
  return rows.map((row) => parseProperties(row[0])).filter((row) => row !== undefined);
}

function parseProperties(value) {
  if (value && typeof value === 'object') return value;
  if (typeof value !== 'string') return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/**
 * Reads garden rows from the hosted store.
 *
 * @param path - PostgREST path including query
 * @param profile - Optional schema profile such as rebuild
 * @returns Rows, or an empty list when the store is missing
 */
export async function readGardenRows(path, profile) {
  const headers = profile ? { 'accept-profile': profile } : {};
  const result = await supabase(path, { headers });
  if (!result.ok || !Array.isArray(result.payload)) return [];
  return result.payload;
}

/**
 * Calls a public rebuild RPC. Rebuild tables stay off PostgREST.
 *
 * @param name - RPC name
 * @param args - RPC arguments
 * @returns Parsed JSON, or null when the call fails
 */
export async function rebuildRpc(name, args = {}) {
  const result = await supabase(`/rest/v1/rpc/${name}`, { method: 'POST', body: args });
  if (!result.ok) return null;
  return result.payload;
}

/**
 * Says whether the dashboard can read rebuild gardens through a public RPC.
 *
 * @returns True when rebuild_list_people answers
 */
export async function rebuildGardenReady() {
  const payload = await rebuildRpc('rebuild_list_people');
  return Array.isArray(payload);
}
