import type { Reachability } from '../model/notice';

const PROBE_TIMEOUT_MS = 4000;

/**
 * Probes whether the host can be reached at all. Any answer counts, an error status too, because
 * `fetch` rejects only on a network failure or an abort.
 */
export async function probeHost(url: string): Promise<Reachability> {
  try {
    await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    return 'reachable';
  } catch {
    return 'unreachable';
  }
}
