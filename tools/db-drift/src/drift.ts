import type { RepositoryEnvFile } from '@trellis/config';

import type { RepositoryMigration } from './migrations.js';

/** How one hosted project stands against the repository's migrations. */
export interface DriftVerdict {
  /** Which environment was asked. */
  readonly environment: RepositoryEnvFile;
  /** The project that answered. */
  readonly projectRef: string;
  /** How many versions it reported, including any the repository does not hold. */
  readonly appliedCount: number;
  /** Migrations the repository holds that the project has not applied, in order. */
  readonly missing: readonly RepositoryMigration[];
  /**
   * Versions the project has applied that the repository does not hold.
   *
   * Rarer than being behind and just as much a disagreement: a migration
   * renamed after it was applied, or applied from a branch that never merged,
   * both land here. The project is then not a copy of this repository's schema,
   * whatever the counts say, so it is reported and it fails the run.
   */
  readonly unknown: readonly string[];
}

/**
 * Compares what a project has applied against what the repository holds.
 *
 * @param environment - Which environment was asked.
 * @param projectRef - The project that answered.
 * @param repository - The repository's own migrations, in order.
 * @param applied - The versions the project reported.
 * @returns Where the two disagree.
 */
export function compareMigrations(
  environment: RepositoryEnvFile,
  projectRef: string,
  repository: readonly RepositoryMigration[],
  applied: readonly string[],
): DriftVerdict {
  const appliedVersions = new Set(applied);
  const repositoryVersions = new Set(repository.map((migration) => migration.version));
  return {
    environment,
    projectRef,
    appliedCount: appliedVersions.size,
    missing: repository.filter((migration) => !appliedVersions.has(migration.version)),
    unknown: applied.filter((version) => !repositoryVersions.has(version)),
  };
}

/**
 * Whether a project and the repository disagree at all.
 *
 * @param verdict - What the comparison found.
 * @returns True when the project is behind, or holds something the repository does not.
 */
export function hasDrifted(verdict: DriftVerdict): boolean {
  return verdict.missing.length > 0 || verdict.unknown.length > 0;
}
