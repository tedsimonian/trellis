import { describe, expect, it } from 'vitest';

import type { Unwatch } from './signals';
import type { Reachability } from './notice';
import { createReachabilityWatch, type ReachabilitySource } from './reachability';

/**
 * A probe the test answers by hand, so the watch's own order is what is under
 * test rather than a promise's.
 */
interface PendingProbe {
  readonly answer: (reachability: Reachability) => void;
  readonly reject: () => void;
}

/** A retry the fake platform has been asked for. */
interface PendingCall {
  readonly onDue: () => void;
  readonly delayMs: number;
  cancelled: boolean;
}

/** The fake platform, plus the handles a test drives it by. */
interface FakePlatform {
  readonly source: ReachabilitySource;
  /** Brings the app back to the foreground, as `AppState` would. */
  readonly foreground: () => void;
  /** Every probe ever asked for, answered ones included. */
  readonly probes: () => readonly PendingProbe[];
  /** The probe still waiting for an answer, or null when none is in flight. */
  readonly inFlight: () => PendingProbe | null;
  /** The retry still waiting, or null when the watch has armed nothing. */
  readonly retry: () => PendingCall | null;
  /** How many foreground watchers have been asked for and not stopped. */
  readonly watching: () => number;
}

/**
 * A platform under the test's control rather than the machine's.
 *
 * @returns The source and the handles that drive it.
 */
function fakePlatform(): FakePlatform {
  let watchers = 0;
  const foregrounds = new Set<() => void>();
  const calls: PendingCall[] = [];
  const probes: PendingProbe[] = [];
  const settled = new Set<PendingProbe>();

  const source: ReachabilitySource = {
    probe: async (): Promise<Reachability> =>
      new Promise<Reachability>((resolve, reject) => {
        const probe: PendingProbe = {
          answer: (reachability) => {
            settled.add(probe);
            resolve(reachability);
          },
          reject: () => {
            settled.add(probe);
            reject(new Error('the probe threw'));
          },
        };
        probes.push(probe);
      }),
    watchForeground: (onForeground: () => void): Unwatch => {
      watchers += 1;
      foregrounds.add(onForeground);
      return () => {
        watchers -= 1;
        foregrounds.delete(onForeground);
      };
    },
    schedule: (onDue: () => void, delayMs: number): Unwatch => {
      const call: PendingCall = { onDue, delayMs, cancelled: false };
      calls.push(call);
      return () => {
        call.cancelled = true;
      };
    },
  };

  return {
    source,
    foreground: () => {
      for (const listener of [...foregrounds]) listener();
    },
    probes: () => probes,
    inFlight: () => {
      const last = probes.at(-1);
      return last === undefined || settled.has(last) ? null : last;
    },
    retry: () => calls.find((call) => !call.cancelled) ?? null,
    watching: () => watchers,
  };
}

/**
 * Answers the probe in flight and lets the promise chain run out.
 *
 * @param platform - The fake platform.
 * @param reachability - What the network says.
 */
async function answer(platform: FakePlatform, reachability: Reachability): Promise<void> {
  platform.inFlight()?.answer(reachability);
  await Promise.resolve();
  await Promise.resolve();
}

describe('createReachabilityWatch', () => {
  it('knows nothing until it has an answer, and asks for one on the first listener', () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);

    expect(watch.read()).toBe('unknown');
    expect(platform.probes()).toHaveLength(0);

    watch.subscribe(() => undefined);

    expect(watch.read()).toBe('unknown');
    expect(platform.probes()).toHaveLength(1);
  });

  it('tells its listeners once the answer arrives', async () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    let told = 0;
    watch.subscribe(() => {
      told += 1;
    });

    await answer(platform, 'unreachable');

    expect(watch.read()).toBe('unreachable');
    expect(told).toBe(1);
  });

  it('says nothing when the answer has not changed', async () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    let told = 0;
    watch.subscribe(() => {
      told += 1;
    });

    await answer(platform, 'reachable');
    platform.foreground();
    await answer(platform, 'reachable');

    expect(told).toBe(1);
  });

  it('asks again when the app comes back to the foreground', async () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    watch.subscribe(() => undefined);
    await answer(platform, 'reachable');

    platform.foreground();

    expect(platform.probes()).toHaveLength(2);
  });

  it('keeps asking while the answer is no, and stops the moment it is yes', async () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    watch.subscribe(() => undefined);
    await answer(platform, 'unreachable');

    const retry = platform.retry();
    expect(retry).not.toBeNull();
    retry?.onDue();
    expect(platform.probes()).toHaveLength(2);

    await answer(platform, 'reachable');

    expect(watch.read()).toBe('reachable');
    expect(platform.retry()).toBeNull();
  });

  it('arms no retry at all while the answer is yes', async () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    watch.subscribe(() => undefined);

    await answer(platform, 'reachable');

    expect(platform.retry()).toBeNull();
  });

  it('takes a probe that throws as no signal, which is the answer it is', async () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    watch.subscribe(() => undefined);

    platform.inFlight()?.reject();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(watch.read()).toBe('unreachable');
  });

  it('never has two probes in flight at once', () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    watch.subscribe(() => undefined);

    platform.foreground();
    platform.foreground();

    expect(platform.probes()).toHaveLength(1);
  });

  it('watches once however many screens are drawing the answer', () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    const first = watch.subscribe(() => undefined);
    const second = watch.subscribe(() => undefined);

    expect(platform.watching()).toBe(1);
    expect(platform.probes()).toHaveLength(1);

    first();
    expect(platform.watching()).toBe(1);

    second();
    expect(platform.watching()).toBe(0);
  });

  it('drops the retry when the last listener leaves, and an answer in flight cannot revive it', async () => {
    const platform = fakePlatform();
    const watch = createReachabilityWatch(platform.source);
    const stop = watch.subscribe(() => undefined);

    stop();
    await answer(platform, 'unreachable');

    expect(platform.retry()).toBeNull();
    expect(platform.watching()).toBe(0);
  });
});
