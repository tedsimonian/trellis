import { readEnv } from './env.mjs';

const CLERK_API = 'https://api.clerk.com/v1';

/**
 * Calls the Clerk Backend API with one secret key. The secret is never returned.
 *
 * @param secret - Clerk secret key
 * @param path - Path under /v1
 * @param options - Method and JSON body
 * @returns Parsed JSON, or throws with the HTTP status
 */
export async function clerkApi(secret, path, options = {}) {
  const response = await fetch(`${CLERK_API}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      authorization: `Bearer ${secret}`,
      'content-type': 'application/json',
      'user-agent': 'TrellisAdminDashboard/1.0',
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      payload?.errors?.[0]?.message ?? `Clerk request failed with status ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return payload;
}

/**
 * Reads the Admin Dashboard Clerk secret.
 *
 * @returns Secret key, or an empty string
 */
export function staffClerkSecret() {
  return readEnv('CLERK_SECRET_KEY');
}

/**
 * Reads the Trellis garden Clerk secret.
 *
 * @returns Secret key, or an empty string
 */
export function gardenClerkSecret() {
  return readEnv('CLERK_GARDEN_SECRET_KEY');
}

/**
 * Lists rows from a Clerk paginated payload.
 *
 * @param payload - Clerk list response
 * @returns The data array, or the payload when it is already a list
 */
export function clerkRows(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}
