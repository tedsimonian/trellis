import { clerkConnection, clerkStaffFromSession } from './clerk.mjs';
import { dropSession, hashToken, newSessionToken, persistSession, readSession } from './persist.mjs';

const COOKIE = 'trellis_admin_session';
const sessions = new Map();

/**
 * Opens a staff session and returns the cookie token.
 *
 * @param staffId - Signed-in staff id
 * @param identity - Clerk staff identity, omitted for a sample staff account
 * @returns Session token
 */
export async function openSession(staffId, identity) {
  const token = identity?.sessionId ? `clerk:${identity.sessionId}` : newSessionToken();
  const record = { staffId, identity, openedAt: Date.now() };
  sessions.set(token, record);
  await persistSession({
    token_hash: hashToken(token),
    staff_id: staffId,
    identity: identity ?? { staffId },
    opened_at: new Date().toISOString(),
  });
  return token;
}

/**
 * Closes a staff session.
 *
 * @param token - Session token from the cookie
 */
export async function closeSession(token) {
  if (token === undefined) return;
  sessions.delete(token);
  await dropSession(hashToken(token));
  if (token.startsWith('clerk:') && clerkConnection().live) {
    await revokeClerkSession(token.slice('clerk:'.length));
  }
}

async function revokeClerkSession(sessionId) {
  try {
    const { createClerkClient } = await import('@clerk/backend');
    const clerk = createClerkClient({
      secretKey: process.env.CLERK_SECRET_KEY,
      publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
    });
    await clerk.sessions.revokeSession(sessionId);
  } catch {
    return;
  }
}

/**
 * Reads the signed-in staff actor for a session token.
 *
 * @param token - Session token from the cookie
 * @param sampleStaff - Lookup for a sample staff id
 * @returns Staff actor, or undefined
 */
export async function actorFromToken(token, sampleStaff) {
  if (token === undefined) return undefined;
  const cached = sessions.get(token);
  if (cached?.identity !== undefined) return cached.identity;
  if (cached?.staffId !== undefined) return sampleStaff(cached.staffId);
  if (token.startsWith('clerk:')) {
    const identity = await clerkStaffFromSession(token.slice('clerk:'.length));
    if (identity === undefined || identity.error) return undefined;
    sessions.set(token, { staffId: identity.id, identity, openedAt: Date.now() });
    return identity;
  }
  const stored = await readSession(hashToken(token));
  if (stored === undefined) return undefined;
  const identity = stored.identity;
  sessions.set(token, {
    staffId: stored.staff_id ?? stored.staffId,
    identity: identity?.role ? identity : undefined,
    openedAt: Date.now(),
  });
  if (identity?.role) return identity;
  return sampleStaff(stored.staff_id ?? stored.staffId);
}

/**
 * Builds the Set-Cookie header that stores a session token.
 *
 * @param token - Session token
 * @returns Cookie header value
 */
export function sessionCookie(token) {
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/`;
}

/**
 * Builds the Set-Cookie header that clears the session.
 *
 * @returns Cookie header value
 */
export function clearCookie() {
  return `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export { COOKIE };
