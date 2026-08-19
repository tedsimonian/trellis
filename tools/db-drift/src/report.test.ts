import { describe, expect, it } from 'vitest';

import { compareMigrations } from './drift.js';
import type { RepositoryMigration } from './migrations.js';
import {
  formatRepositoryLine,
  formatResult,
  formatSummary,
  isFailure,
  type EnvironmentResult,
} from './report.js';

/** Two migrations, standing in for the repository's own. */
const REPOSITORY: readonly RepositoryMigration[] = [
  { version: '0001', file: '0001_one.sql' },
  { version: '0002', file: '0002_two.sql' },
];

/** A development project holding both of them. */
const LEVEL: EnvironmentResult = {
  kind: 'checked',
  verdict: compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
};

/** A production project holding neither, which is what production really held on 19 August 2026. */
const BEHIND: EnvironmentResult = {
  kind: 'checked',
  verdict: compareMigrations('production', 'zzzzzzzzzzzzzzzzzzzz', REPOSITORY, []),
};

describe('formatRepositoryLine', () => {
  it('names the count and the newest migration', () => {
    expect(formatRepositoryLine(REPOSITORY)).toBe(
      'The repository holds 2 migrations, up to 0002_two.sql.',
    );
  });
});

describe('formatResult', () => {
  it('says a level project in one line, because there is nothing to act on', () => {
    expect(formatResult(LEVEL)).toBe(
      'development (abcdefghijklmnopqrst): level. 2 migrations were applied.',
    );
  });

  it('names every file a project behind the repository is missing', () => {
    const lines = formatResult(BEHIND);
    expect(lines).toMatch(/production \(zzzzzzzzzzzzzzzzzzzz\): BEHIND\./);
    expect(lines).toContain('2 migrations were never applied to it');
    expect(lines).toContain('0001_one.sql');
    expect(lines).toContain('0002_two.sql');
  });

  it('counts one missing migration in the singular, because 1 migrations is a sentence nobody trusts', () => {
    const one: EnvironmentResult = {
      kind: 'checked',
      verdict: compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001']),
    };
    expect(formatResult(one)).toContain('1 migration was never applied to it');
  });

  it('reports a version the repository does not hold', () => {
    const ahead: EnvironmentResult = {
      kind: 'checked',
      verdict: compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, [
        '0001',
        '0002',
        '0003',
      ]),
    };
    expect(formatResult(ahead)).toMatch(/does not hold: 0003/);
  });

  it('says out loud that an environment was not checked, rather than passing over it', () => {
    const skipped: EnvironmentResult = { kind: 'not-recorded', environment: 'production' };
    expect(formatResult(skipped)).toMatch(/not checked/);
    expect(formatResult(skipped)).toMatch(/\.env\.production/);
  });

  it('says out loud that a recorded project could not be asked', () => {
    const unreachable: EnvironmentResult = {
      kind: 'unreachable',
      environment: 'production',
      projectRef: 'zzzzzzzzzzzzzzzzzzzz',
      reason: 'password authentication failed',
    };
    expect(formatResult(unreachable)).toMatch(/could not be asked/);
    expect(formatResult(unreachable)).toMatch(/password authentication failed/);
  });
});

describe('isFailure', () => {
  it('passes a level project', () => {
    expect(isFailure(LEVEL)).toBe(false);
  });

  it('fails a project that is behind', () => {
    expect(isFailure(BEHIND)).toBe(true);
  });

  it('fails a project that could not be asked, because that is not an assurance either', () => {
    expect(
      isFailure({
        kind: 'unreachable',
        environment: 'production',
        projectRef: 'zzzzzzzzzzzzzzzzzzzz',
        reason: 'timed out',
      }),
    ).toBe(true);
  });

  it('passes an environment nothing is recorded for, because there is no project to be wrong', () => {
    expect(isFailure({ kind: 'not-recorded', environment: 'production' })).toBe(false);
  });
});

describe('formatSummary', () => {
  it('says so in one line when everything asked is level', () => {
    expect(formatSummary([LEVEL, { kind: 'not-recorded', environment: 'production' }])).toBe(
      'Every hosted project this machine could ask holds every migration the repository does.',
    );
  });

  it('names each environment that does not match', () => {
    expect(formatSummary([LEVEL, BEHIND])).toMatch(/^production does not match the repository\./);
  });

  it('names the command that catches a project up, and the document behind it', () => {
    expect(formatSummary([BEHIND])).toMatch(/pnpm db:migrate --environment <name>/);
    expect(formatSummary([BEHIND])).toMatch(/tools\/db-migrate\/README\.md/);
  });
});
