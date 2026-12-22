import { randomBytes } from 'node:crypto';

const COOKIE = 'trellis_admin_session';
const sessions = new Map();

/**
 * Opens a staff session and returns the cookie token.
 *
 * @param staffId - Signed-in staff id
 * @returns Session token
 */
export function openSession(staffId) {
  const token = randomBytes(24).toString('hex');
  sessions.set(token, { staffId, openedAt: Date.now() });
  return token;
}

/**
 * Closes a staff session.
 *
 * @param token - Session token from the cookie
 */
export function closeSession(token) {
  if (token !== undefined) sessions.delete(token);
}

/**
 * Reads the staff id for a session token.
 *
 * @param token - Session token from the cookie
 * @returns Staff id, or undefined
 */
export function staffIdFor(token) {
  if (token === undefined) return undefined;
  return sessions.get(token)?.staffId;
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
