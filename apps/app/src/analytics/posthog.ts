import type { SendOutcome } from './analytics';
import type { FlagsRequest } from './flags';
import type { CaptureBatch } from './payload';

/**
 * The two requests this product makes of PostHog, and nothing else.
 *
 * **No software development kit, and that is the decision worth reading.** The
 * service publishes a React Native client, and it composes a property bag onto
 * every event before sending it: the make and model of the handset, its name,
 * its locale, its timezone, the size of its screen, its operating system and its
 * version. Several of those are exactly what this boundary exists to refuse, and
 * a client that builds its own payload defeats a vocabulary closed in the type
 * system however carefully the call sites are written. So the payload is built
 * here, in `payload.ts`, out of declarations, and this file is the two calls
 * that carry it.
 *
 * It costs the things that client does that this cannot: session replay,
 * autocapture, surveys and the client's own flag caching. None of those is
 * wanted. Autocapture in particular is the opposite of what was asked for, since
 * it records every press including what was typed into the field being pressed.
 *
 * It also costs a native module, which is the other half of it: nothing is added
 * to the build at all, so the runtime version the phone matches an update
 * against is untouched.
 *
 * Nothing here decides anything. `analytics.ts` holds the rules and this is its
 * platform, in the same split `reachability.ts` keeps with `probe-host.ts`.
 */

/** Where a batch of measurements is posted. */
const CAPTURE_PATH = '/batch/';

/**
 * Where the flags are read.
 *
 * The version is part of the address rather than a header, and it is the version
 * whose answer `flagReadingFrom` parses: version one answers a flat map of names
 * to values and version two answers an object per flag, which is what carries an
 * experiment's arm beside whether it is on.
 */
const FLAGS_PATH = '/flags/?v=2';

/**
 * How long either request may take, in milliseconds.
 *
 * Ten seconds, which is longer than the four `probe-host.ts` waits and far
 * shorter than the ceilings `onboarding/season-for.ts` measures. Nobody is
 * waiting on either of these: no screen is held up, no control is disabled, and
 * a request that runs out of time is a measurement sent on the next attempt or a
 * flag that stays off. The ceiling is there to stop a request outliving the
 * foreground rather than to bound anything a gardener can feel.
 */
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * The lowest status that means the service itself is in trouble.
 *
 * Below it the service answered about this request, and the answer will be the
 * same next time: a key the project does not know is the case that matters, and
 * it is a 401. At or above it the service is having a bad minute, which is worth
 * trying again for exactly as a network failure is.
 */
const LEAST_SERVER_STATUS = 500;

/** What every request carries, because both bodies are JSON. */
const JSON_HEADERS = { 'Content-Type': 'application/json' };

/**
 * Posts one body and says what came back.
 *
 * @param url - Where to post.
 * @param body - What to post.
 * @returns The response, or null where nothing came back at all.
 */
async function post(url: string, body: unknown): Promise<Response | null> {
  try {
    return await fetch(url, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

/**
 * Sends one batch of measurements.
 *
 * @param host - The service's address.
 * @param batch - The measurements.
 * @returns What it came to. It never rejects.
 */
export async function sendToPostHog(host: string, batch: CaptureBatch): Promise<SendOutcome> {
  const response = await post(`${host}${CAPTURE_PATH}`, batch);
  if (response === null) return 'unreachable';
  if (response.ok) return 'sent';
  return response.status >= LEAST_SERVER_STATUS ? 'unreachable' : 'refused';
}

/**
 * Asks what the flags say.
 *
 * @param host - The service's address.
 * @param request - What to ask.
 * @returns The decoded answer, or null where none came back. It never rejects.
 */
export async function readPostHogFlags(host: string, request: FlagsRequest): Promise<unknown> {
  const response = await post(`${host}${FLAGS_PATH}`, request);
  if (response === null || !response.ok) return null;
  try {
    return await response.json();
  } catch {
    // An answer that is not JSON is an answer about something other than the
    // flags, which is the same as not having asked. `flagReadingFrom` refuses a
    // null just as it refuses a body of the wrong shape.
    return null;
  }
}
