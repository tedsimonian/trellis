import type { SendOutcome } from './analytics';
import type { FlagsRequest } from './flags';
import type { CaptureBatch } from './payload';

const CAPTURE_PATH = '/batch/';

// PostHog's flags endpoint answers a flat map of names to values at `v=1` and an object per flag,
// carrying an experiment's arm, at `v=2`.
const FLAGS_PATH = '/flags/?v=2';

const REQUEST_TIMEOUT_MS = 10_000;

const LEAST_SERVER_STATUS = 500;

const JSON_HEADERS = { 'Content-Type': 'application/json' };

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

export async function sendToPostHog(host: string, batch: CaptureBatch): Promise<SendOutcome> {
  const response = await post(`${host}${CAPTURE_PATH}`, batch);
  if (response === null) return 'unreachable';
  if (response.ok) return 'sent';
  return response.status >= LEAST_SERVER_STATUS ? 'unreachable' : 'refused';
}

/**
 * Asks PostHog for the flags at version 2 of the endpoint, which answers an object per flag
 * carrying an experiment's arm where version 1 answers a flat map. Answers null when nothing usable
 * came back.
 */
export async function readPostHogFlags(host: string, request: FlagsRequest): Promise<unknown> {
  const response = await post(`${host}${FLAGS_PATH}`, request);
  if (response?.ok !== true) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}
