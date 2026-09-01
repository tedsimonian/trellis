import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Crash } from './crash';
import { watchForFatalCrashes } from './fatal';

/**
 * The third layer, proved in both the runtimes it can meet.
 *
 * It reads the handler off `globalThis` rather than naming `ErrorUtils`, so it
 * has two paths and the drawn tests only ever walk one of them: this runner has
 * no React Native polyfills, so the boundary that mounts it under
 * `reaches-the-screen.test.tsx` always takes the early return. That leaves the
 * path that really installs a handler covered by nothing, which is the whole
 * reason this file exists. It stands a handler in for the runtime's and drives
 * the real one.
 */

/** What React Native's own `ErrorUtils` publishes, as much of it as this reads. */
interface RuntimeErrorUtils {
  getGlobalHandler: () => (thrown: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (thrown: unknown, isFatal?: boolean) => void) => void;
}

/** The global as this module sees it, so a test can put one there and take it away. */
interface RuntimeHost {
  ErrorUtils?: RuntimeErrorUtils;
}

/**
 * Stands a handler in for the runtime's, in the shape React Native holds one.
 *
 * @returns The runtime's own record of what was installed and what reached it.
 */
function standInRuntime(): {
  readonly installed: () => (thrown: unknown, isFatal?: boolean) => void;
  readonly wentToThePrevious: ReturnType<typeof vi.fn>;
} {
  const wentToThePrevious = vi.fn();
  let handler: (thrown: unknown, isFatal?: boolean) => void = wentToThePrevious;

  (globalThis as RuntimeHost).ErrorUtils = {
    getGlobalHandler: () => handler,
    setGlobalHandler: (next) => {
      handler = next;
    },
  };

  return { installed: () => handler, wentToThePrevious };
}

afterEach(() => {
  delete (globalThis as RuntimeHost).ErrorUtils;
});

describe('where the runtime publishes a global handler', () => {
  it('reports a fatal crash and does not pass it on', () => {
    const runtime = standInRuntime();
    const reported: Crash[] = [];

    watchForFatalCrashes((crash) => {
      reported.push(crash);
    });
    runtime.installed()(new Error('a native module that was not there'), true);

    expect(reported).toHaveLength(1);
    expect(reported[0]?.message).toBe('Error: a native module that was not there');
    // Passing it on is what closes a release build, which is the one thing the
    // screen cannot survive.
    expect(runtime.wentToThePrevious).not.toHaveBeenCalled();
  });

  it('passes a non-fatal one straight on, so LogBox still says it', () => {
    const runtime = standInRuntime();
    const report = vi.fn();

    watchForFatalCrashes(report);
    const thrown = new Error('something went wrong somewhere else');
    runtime.installed()(thrown, false);

    expect(report).not.toHaveBeenCalled();
    expect(runtime.wentToThePrevious).toHaveBeenCalledWith(thrown, false);
  });

  it('puts the previous handler back when it is stopped', () => {
    const runtime = standInRuntime();
    const before = runtime.installed();

    const stop = watchForFatalCrashes(vi.fn());
    expect(runtime.installed()).not.toBe(before);

    stop();
    expect(runtime.installed()).toBe(before);
  });
});

describe('where the runtime publishes none', () => {
  it('has no third layer rather than throwing', () => {
    expect((globalThis as RuntimeHost).ErrorUtils).toBeUndefined();

    const stop = watchForFatalCrashes(vi.fn());

    // A guard that throws where it cannot be installed would make the crash
    // guard the crash, which is the one thing none of this may ever do.
    expect(() => {
      stop();
    }).not.toThrow();
  });
});
