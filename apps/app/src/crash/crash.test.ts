import { describe, expect, it } from 'vitest';

import { crashFrom } from './crash';

/**
 * What the app can say about whatever a `catch` was handed.
 *
 * JavaScript lets any value be thrown, and the two the app really meets are an
 * `Error` from a module that failed to load and, occasionally, a string from a
 * library that never got the memo. Everything else is described rather than
 * dropped, because the screen this feeds is the only thing anybody has to go on.
 */

/** A value whose own description throws, which is the case that must not spread. */
const UNDESCRIBABLE = {
  toString(): string {
    throw new Error('this value refuses to be described');
  },
};

describe('crashFrom', () => {
  it('names the kind of error and what it said', () => {
    expect(crashFrom(new TypeError('undefined is not a function'))).toMatchObject({
      message: 'TypeError: undefined is not a function',
    });
  });

  it('falls back to the kind alone where the error said nothing', () => {
    expect(crashFrom(new RangeError('')).message).toBe('RangeError');
  });

  it('keeps the stack, which is the half a person acts on', () => {
    const stack = crashFrom(new Error('boom')).stack;

    expect(stack).toContain('boom');
    expect(stack).toContain('crash.test');
  });

  it('takes a thrown string as the message, with no stack to report', () => {
    expect(crashFrom('the bundle went missing')).toEqual({
      message: 'the bundle went missing',
      stack: null,
    });
  });

  it('describes anything else rather than drawing a blank heading', () => {
    expect(crashFrom({ code: 42 }).message).toContain('[object Object]');
    expect(crashFrom(undefined).message).toContain('undefined');
    expect(crashFrom('').message).toContain('Something that is not an error');
  });

  it('survives a value that throws when it is described', () => {
    // A crash reporter that crashes reports nothing, so the describing is
    // guarded too.
    expect(crashFrom(UNDESCRIBABLE).message).toContain('cannot be described');
  });
});
