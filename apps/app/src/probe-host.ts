import type { Reachability } from './notice';

/**
 * Asking one host whether it answers, which is the whole of what this app means
 * by having signal.
 *
 * Its own file so that `use-reachability.ts` stays the edge that decides which
 * host is asked, and this stays the request: the timeout and what counts as an
 * answer live here and nowhere else.
 *
 * Any answer at all is signal: a 404 proves the request got out and came back,
 * which is the whole question. Only a network failure or a timeout means there
 * is no signal here.
 */

/**
 * How long to wait for an answer, in milliseconds.
 *
 * Short, because this decides whether one line of text appears and the screen
 * behind it is already drawn from what the app had. Waiting longer would only
 * make a bad connection look like a working one for longer.
 */
const PROBE_TIMEOUT_MS = 4000;

/**
 * Asks whether a host answers.
 *
 * @param url - The host to ask.
 * @returns Whether there is signal. It never rejects: a failure is an answer.
 */
export async function probeHost(url: string): Promise<Reachability> {
  try {
    await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    return 'reachable';
  } catch {
    return 'unreachable';
  }
}
