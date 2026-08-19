import { describe, expect, it } from 'vitest';

import { chooseEnvironment } from './target.js';

/** The two arguments Node puts in front of a command's own, which the reader skips. */
const NODE = ['node', 'cli.ts'];

describe('chooseEnvironment', () => {
  it('reads the environment the caller named', () => {
    expect(chooseEnvironment([...NODE, '--environment', 'production'])).toBe('production');
    expect(chooseEnvironment([...NODE, '--environment', 'development'])).toBe('development');
  });

  it('refuses a run that names no environment, because a write has no default', () => {
    expect(() => chooseEnvironment([...NODE])).toThrow(/--environment must be/);
  });

  it('refuses an environment that is not one of the two', () => {
    expect(() => chooseEnvironment([...NODE, '--environment', 'staging'])).toThrow(
      /--environment must be development or production/,
    );
  });

  it('reads the environment whichever order the other flags come in', () => {
    expect(
      chooseEnvironment([
        ...NODE,
        '--dry-run',
        '--expect-project-ref',
        'abcdefghijklmnopqrst',
        '--environment',
        'production',
      ]),
    ).toBe('production');
  });
});
