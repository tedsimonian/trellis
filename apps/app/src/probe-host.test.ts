import { afterEach, describe, expect, it, vi } from 'vitest';

import { probeHost } from './probe-host';

/**
 * That any answer at all is signal, and that only silence is not.
 *
 * The rule is one line of code and it is the whole of what the app means by
 * having signal, so it is worth stating: a 404 proves the request got out and
 * came back, and the app draws no band over it. Before this file the claim lived
 * only in a comment, and the visual harness now puts the same function to a
 * different host, so two callers depend on it.
 */

/** The host under test. Any address, because nothing here reaches one. */
const HOST = 'https://example.invalid';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the reachability probe', () => {
  it('reads any answer as signal, a refusal included', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null, { status: 404 }))),
    );
    await expect(probeHost(HOST)).resolves.toBe('reachable');
  });

  it('reads a request that never came back as no signal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    await expect(probeHost(HOST)).resolves.toBe('unreachable');
  });

  it('asks for the head of the host it was given, and gives up on its own', async () => {
    const fake = vi.fn(() => Promise.resolve(new Response()));
    vi.stubGlobal('fetch', fake);
    await probeHost(HOST);
    expect(fake).toHaveBeenCalledTimes(1);
    const [url, options] = fake.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(HOST);
    expect(options.method).toBe('HEAD');
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });
});
