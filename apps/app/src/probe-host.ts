import type { Reachability } from './notice';

/**
 * Asking one host whether it answers, which is the whole of what this app means
 * by having signal.
 *
 * Its own file because two edges ask it. `use-reachability.ts` asks the host the
 * app talks to, and `use-reachability.harness.ts` asks the host that served the
 * page, and neither of them is a decision: which host is asked is the only thing
 * that differs between a phone in a garden and a browser in front of the visual
 * harness. Keeping the request here is what stops the harness carrying a second
 * copy of the timeout and of what counts as an answer.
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
