import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_BYTES = 32;

/**
 * Hashes a sample staff password with a fresh salt.
 *
 * @param password - Plain sample password
 * @returns Salt and hash joined by a colon
 */
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_BYTES).toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Checks a typed password against a stored salt and hash.
 *
 * @param password - Password typed at sign-in
 * @param stored - Salt and hash from the staff record
 * @returns True when the password matches
 */
export function passwordMatches(password, stored) {
  const [salt, hash] = stored.split(':');
  if (salt === undefined || hash === undefined) return false;
  const next = scryptSync(password, salt, KEY_BYTES);
  const known = Buffer.from(hash, 'hex');
  if (known.length !== next.length) return false;
  return timingSafeEqual(known, next);
}
