import { isStaffRole } from './permissions.mjs';

/**
 * Reports whether Clerk staff sign-in can run. The secret key is never returned.
 *
 * @returns Connection facts for the staff dashboard
 */
export function clerkConnection() {
  const secret = readEnv('CLERK_SECRET_KEY');
  const publishable = readEnv('CLERK_PUBLISHABLE_KEY');
  return {
    connected: Boolean(secret && publishable),
    publishableKey: publishable,
    frontendApi: clerkFrontendApi(publishable),
    secretSet: Boolean(secret),
    missing: missingClerk(secret, publishable),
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

function readEnv(name) {
  const value = process.env[name];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : '';
}

function missingClerk(secret, publishable) {
  const missing = [];
  if (secret === '') missing.push('CLERK_SECRET_KEY');
  if (publishable === '') missing.push('CLERK_PUBLISHABLE_KEY');
  return missing;
}

/**
 * Turns a Clerk organization role into a Trellis staff role.
 *
 * @param orgRole - Clerk role such as org:support or support
 * @returns A known staff role, or an empty string
 */
export function staffRoleFromClerk(orgRole) {
  const raw = String(orgRole ?? '')
    .trim()
    .toLowerCase()
    .replace(/^org:/u, '');
  return isStaffRole(raw) ? raw : '';
}

/**
 * Verifies a Clerk session token and returns the staff identity. Needs Clerk keys.
 *
 * @param request - Incoming Node request
 * @returns Staff identity, or an error
 */
export async function clerkStaffFrom(request) {
  const connection = clerkConnection();
  if (!connection.connected) {
    return { error: 'Clerk is not connected.', status: 503 };
  }
  const token = bearerToken(request);
  if (token === '') return { error: 'Clerk session token is missing.', status: 401 };
  try {
    return await verifyClerkToken(token);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Clerk could not verify that session.',
      status: 401,
    };
  }
}

function bearerToken(request) {
  const header = request.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

async function verifyClerkToken(token) {
  const { createClerkClient } = await import('@clerk/backend');
  const clerk = createClerkClient({
    secretKey: readEnv('CLERK_SECRET_KEY'),
    publishableKey: readEnv('CLERK_PUBLISHABLE_KEY'),
  });
  const fake = new Request('http://127.0.0.1/api/clerk/session', {
    headers: { authorization: `Bearer ${token}` },
  });
  const state = await clerk.authenticateRequest(fake, {
    secretKey: readEnv('CLERK_SECRET_KEY'),
    publishableKey: readEnv('CLERK_PUBLISHABLE_KEY'),
    authorizedParties: ['http://127.0.0.1:4177', 'http://localhost:4177'],
  });
  if (!state.isAuthenticated) return { error: 'Clerk did not accept that session.', status: 401 };
  const auth = state.toAuth();
  const role = staffRoleFromClerk(auth.orgRole);
  if (role === '') {
    return { error: 'This Clerk account has no Trellis staff role.', status: 403 };
  }
  const user = await clerk.users.getUser(auth.userId);
  const email = user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? '';
  return {
    id: auth.userId,
    name: [user.firstName, user.lastName].filter(Boolean).join(' ') || email || auth.userId,
    email,
    role,
  };
}
