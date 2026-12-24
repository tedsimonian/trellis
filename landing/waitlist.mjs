import process from 'node:process';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const EMAIL_MAX = 254;
const EMAIL_MIN = 3;
const SOURCE_MAX = 40;
const SECRET_KEY_PREFIX = 'sb_secret_';
const UNIQUE_VIOLATION = '23505';
const WAITLIST_TABLE = 'waitlist_signups';

/**
 * Turns a posted body into a waitlist action, or into the error the page shows.
 *
 * @param parsed - the JSON body
 * @returns the action to take
 */
export function readSignup(parsed) {
  const website = typeof parsed?.website === 'string' ? parsed.website.trim() : '';
  if (website !== '') {
    return { kind: 'honeypot' };
  }

  const email = typeof parsed?.email === 'string' ? parsed.email.trim().toLowerCase() : '';
  if (email.length < EMAIL_MIN || email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) {
    return { kind: 'invalid' };
  }

  const source =
    typeof parsed?.source === 'string' && parsed.source.trim() !== ''
      ? parsed.source.trim().slice(0, SOURCE_MAX)
      : 'page';
  return { kind: 'signup', email, source };
}

/**
 * Reads the hosted store credentials. The secret key stays on the server.
 *
 * @param env - the process environment
 * @returns the project address and secret key, or null when either is missing
 */
function storeCredentials(env) {
  const url = env.SUPABASE_URL;
  const secretKey = env.SUPABASE_SECRET_KEY;
  if (typeof url !== 'string' || url === '' || secretKey?.startsWith(SECRET_KEY_PREFIX) !== true) {
    return null;
  }
  return { url, secretKey };
}

/**
 * Writes one signup to the hosted waitlist, or reports that the email is already there.
 *
 * @param signup - the email and the place on the page it came from
 * @param env - the process environment that holds the store credentials
 * @returns the stored status
 */
export async function storeSignup(signup, env = process.env) {
  const credentials = storeCredentials(env);
  if (credentials === null) {
    throw new Error('waitlist store is unset');
  }

  const response = await fetch(`${credentials.url}/rest/v1/${WAITLIST_TABLE}`, {
    method: 'POST',
    headers: {
      apikey: credentials.secretKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ email: signup.email, source: signup.source }),
  });

  if (response.ok) {
    return { status: 'subscribed', email: signup.email };
  }

  const payload = await response.json().catch(() => ({}));
  if (response.status === 409 || payload.code === UNIQUE_VIOLATION) {
    return { status: 'already_subscribed', email: signup.email };
  }

  throw new Error('waitlist store refused the signup');
}

/**
 * Answers one waitlist post.
 *
 * @param parsed - the JSON body
 * @param env - the process environment that holds the store credentials
 * @returns the HTTP status and JSON body
 */
export async function answerWaitlist(parsed, env = process.env) {
  const action = readSignup(parsed);
  if (action.kind === 'invalid') {
    return { status: 400, body: { ok: false, error: 'Please enter a valid email address.' } };
  }
  if (action.kind === 'honeypot') {
    return { status: 200, body: { ok: true, status: 'subscribed', email: '' } };
  }

  try {
    const stored = await storeSignup(action, env);
    return { status: 200, body: { ok: true, status: stored.status, email: stored.email } };
  } catch {
    return { status: 500, body: { ok: false, error: 'Could not save your email right now.' } };
  }
}
