import { describe, expect, it } from 'vitest';

import { compareMigrations, hasDrifted, type DriftVerdict } from './drift.js';
import type { RepositoryMigration } from './migrations.js';

/** Four migrations, standing in for the repository's own. */
const REPOSITORY: readonly RepositoryMigration[] = [
  { version: '0001', file: '0001_one.sql' },
  { version: '0002', file: '0002_two.sql' },
  { version: '0003', file: '0003_three.sql' },
  { version: '0004', file: '0004_four.sql' },
];

/**
 * Compares against the four above.
 *
 * @param applied - The versions the project reported.
 * @returns The verdict.
 */
function verdictFor(applied: readonly string[]): DriftVerdict {
  return compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, applied);
}

describe('compareMigrations', () => {
  it('finds no drift when the project has every migration', () => {
    const verdict = verdictFor(['0001', '0002', '0003', '0004']);
    expect(hasDrifted(verdict)).toBe(false);
    expect(verdict.appliedCount).toBe(REPOSITORY.length);
  });

  it('names the migrations a project behind the repository has never applied', () => {
    const verdict = verdictFor(['0001', '0002']);
    expect(verdict.missing.map((migration) => migration.file)).toEqual([
      '0003_three.sql',
      '0004_four.sql',
    ]);
    expect(hasDrifted(verdict)).toBe(true);
  });

  it('reports the whole set as missing when a project has nothing at all', () => {
    expect(verdictFor([]).missing).toHaveLength(REPOSITORY.length);
  });

  it('finds a gap in the middle, not only a tail', () => {
    expect(verdictFor(['0001', '0003', '0004']).missing.map((one) => one.version)).toEqual([
      '0002',
    ]);
  });

  it('reports a version the repository does not hold as a disagreement of its own', () => {
    const verdict = verdictFor(['0001', '0002', '0003', '0004', '0005']);
    expect(verdict.missing).toHaveLength(0);
    expect(verdict.unknown).toEqual(['0005']);
    expect(hasDrifted(verdict)).toBe(true);
  });

  it('does not care what order a project reported its versions in', () => {
    expect(hasDrifted(verdictFor(['0004', '0002', '0003', '0001']))).toBe(false);
  });
});
