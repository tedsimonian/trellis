import type { Reachability } from '../model/notice';

const PROBE_TIMEOUT_MS = 4000;

// fetch rejects only on a network failure or an abort and never on an HTTP status, so any response at all proves the request got out and came back: https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch
export async function probeHost(url: string): Promise<Reachability> {
  try {
    await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    return 'reachable';
  } catch {
    return 'unreachable';
  }
}
