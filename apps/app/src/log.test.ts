import { afterEach, describe, expect, it, vi } from 'vitest';

import { logFailure } from './log';

/**
 * The one rule this module holds: a failure the product does not speak about
 * still leaves a line somewhere a person can read it.
 *
 * The platform call is asserted rather than injected, because the platform call
 * is the whole of the module. A log with its writing passed in would prove that
 * a caller was handed something and prove nothing about where it went.
 */

afterEach(() => {
  vi.restoreAllMocks();
});

describe('logFailure', () => {
  it('writes the act and the reason where a device log will carry them', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    logFailure('the garden did not reach the account', 'no such function');

    expect(warn.mock.calls).toStrictEqual([
      ['trellis: the garden did not reach the account: no such function'],
    ]);
  });

  it('warns rather than raising, because nothing crashed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    logFailure('a thing did not happen', 'a reason');

    // A stack trace here would describe this module rather than the failure,
    // and the flow the caller was in finished either way.
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).not.toHaveBeenCalled();
  });
});
