import { describe, expect, it } from 'vitest';

import { chooseEnvironments, refuseInContinuousIntegration } from './run.js';

/**
 * An argument vector as `process.argv` gives it, with the runtime and the
 * script in front of the flags.
 *
 * @param flags - The flags a person typed.
 * @returns The whole vector.
 */
function argv(...flags: readonly string[]): readonly string[] {
  return ['node', 'cli.ts', ...flags];
}

describe('chooseEnvironments', () => {
  it('asks both hosted projects when nothing is named', () => {
    expect(chooseEnvironments(argv())).toEqual(['development', 'production']);
  });

  it('asks the one named, and only that one', () => {
    expect(chooseEnvironments(argv('--environment', 'production'))).toEqual(['production']);
  });

  it('refuses an environment that is not one, rather than quietly asking both', () => {
    expect(() => chooseEnvironments(argv('--environment', 'staging'))).toThrow(
      /--environment must be development or production/,
    );
  });
});

describe('refuseInContinuousIntegration', () => {
  it('lets a machine with no CI in its environment through', () => {
    expect(() => {
      refuseInContinuousIntegration({});
    }).not.toThrow();
  });

  it("refuses a runner, because the command's whole input is a database password", () => {
    expect(() => {
      refuseInContinuousIntegration({ CI: 'true' });
    }).toThrow(/does not run in continuous integration/);
  });

  it('lets the values that do not mean a runner through', () => {
    for (const value of ['', 'false', '0']) {
      expect(() => {
        refuseInContinuousIntegration({ CI: value });
      }).not.toThrow();
    }
  });
});
