import { REPOSITORY_ENV_FILE_NAMES, type RepositoryEnvFile } from '@trellis/config';

import { hasDrifted, type DriftVerdict } from './drift.js';
import type { RepositoryMigration } from './migrations.js';

/** How each missing migration is indented under the environment it is missing from. */
const LIST_INDENT = '    ';

/** How a note about an environment is indented under its heading. */
const NOTE_INDENT = '  ';

/** What asking one environment came to. */
export type EnvironmentResult =
  /** The project answered, and this is how it stands. */
  | { readonly kind: 'checked'; readonly verdict: DriftVerdict }
  /** No project is recorded for this environment on this machine. */
  | { readonly kind: 'not-recorded'; readonly environment: RepositoryEnvFile }
  /** A project is recorded and it could not be asked. */
  | {
      readonly kind: 'unreachable';
      readonly environment: RepositoryEnvFile;
      readonly projectRef: string;
      readonly reason: string;
    };

/**
 * A count and the thing being counted, in the number the count calls for.
 *
 * Both words this command counts take a plain `s`, so there is no table here
 * and no library. What there is, is one place that decides, because "1
 * migrations" is the kind of sentence a reader stops trusting the rest of.
 *
 * @param count - How many there are.
 * @param noun - The singular noun.
 * @returns The count and the noun, with the verb that agrees with it.
 */
function countOf(count: number, noun: string): string {
  return count === 1 ? `1 ${noun} was` : `${count} ${noun}s were`;
}

/**
 * The line that says what the comparison is being made against.
 *
 * @param repository - The repository's own migrations, in order.
 * @returns One line naming the count and the newest migration.
 */
export function formatRepositoryLine(repository: readonly RepositoryMigration[]): string {
  const newest = repository.at(-1);
  const upTo = newest === undefined ? '' : `, up to ${newest.file}`;
  return `The repository holds ${repository.length} migrations${upTo}.`;
}

/**
 * How one project that answered is reported.
 *
 * A project that is level gets one line, because there is nothing to act on. A
 * project that is behind gets the filenames, because the filename is the thing
 * a person applies and a count on its own sends them looking for it.
 *
 * @param verdict - What the comparison found.
 * @returns The lines for that environment.
 */
export function formatVerdict(verdict: DriftVerdict): string {
  const head = `${verdict.environment} (${verdict.projectRef})`;
  if (!hasDrifted(verdict)) {
    return `${head}: level. ${countOf(verdict.appliedCount, 'migration')} applied.`;
  }
  const lines = [`${head}: BEHIND.`];
  if (verdict.missing.length > 0) {
    lines.push(
      `${NOTE_INDENT}${countOf(verdict.missing.length, 'migration')} never applied to it:`,
    );
    for (const migration of verdict.missing) lines.push(`${LIST_INDENT}${migration.file}`);
  }
  if (verdict.unknown.length > 0) {
    lines.push(
      `${NOTE_INDENT}${countOf(verdict.unknown.length, 'version')} applied that this repository does not hold: ${verdict.unknown.join(', ')}.`,
      `${NOTE_INDENT}So it is not a copy of this schema, whatever the counts say.`,
    );
  }
  return lines.join('\n');
}

/**
 * How an environment nothing is recorded for is reported.
 *
 * Said out loud rather than passed over in silence. An environment quietly
 * skipped is the same shape of failure this whole command exists to end.
 *
 * @param environment - The environment with no project recorded.
 * @returns The lines for it.
 */
function formatNotRecorded(environment: RepositoryEnvFile): string {
  const file = REPOSITORY_ENV_FILE_NAMES[environment];
  return [
    `${environment}: not checked.`,
    `${NOTE_INDENT}${file} at the repository root names no SUPABASE_PROJECT_REF, so there is no ${environment} project for this machine to ask.`,
  ].join('\n');
}

/**
 * How a project that could not be asked is reported.
 *
 * @param environment - The environment that was being asked.
 * @param projectRef - The project it names.
 * @param reason - Why the ask failed, already stripped of any secret.
 * @returns The lines for it.
 */
function formatUnreachable(
  environment: RepositoryEnvFile,
  projectRef: string,
  reason: string,
): string {
  // The reason comes from the Supabase CLI and runs to several lines, so every
  // one of them is indented rather than only the first. A second line flush
  // against the margin reads as a fact about the run rather than about this
  // project.
  const indented = reason.split('\n').map((line) => `${NOTE_INDENT}${line}`);
  return [`${environment} (${projectRef}): could not be asked.`, ...indented].join('\n');
}

/**
 * How one result is reported, whichever of the three it is.
 *
 * @param result - What asking that environment came to.
 * @returns The lines for it.
 */
export function formatResult(result: EnvironmentResult): string {
  if (result.kind === 'not-recorded') return formatNotRecorded(result.environment);
  if (result.kind === 'unreachable') {
    return formatUnreachable(result.environment, result.projectRef, result.reason);
  }
  return formatVerdict(result.verdict);
}

/**
 * Whether one result is a reason to fail the run.
 *
 * A project that drifted and a project that could not be asked both fail, and
 * for the same reason: neither one is an assurance that the hosted schema is
 * the schema this repository holds. An environment nothing is recorded for is
 * not a failure, because there is no project to be wrong about.
 *
 * @param result - What asking that environment came to.
 * @returns True when the run must exit non-zero because of it.
 */
export function isFailure(result: EnvironmentResult): boolean {
  if (result.kind === 'not-recorded') return false;
  return result.kind === 'unreachable' || hasDrifted(result.verdict);
}

/**
 * Which environment one result is about.
 *
 * A checked result carries it inside the verdict and the other two carry it
 * themselves, so this is the one place that difference has to be known.
 *
 * @param result - What asking that environment came to.
 * @returns The environment.
 */
function environmentOf(result: EnvironmentResult): RepositoryEnvFile {
  return result.kind === 'checked' ? result.verdict.environment : result.environment;
}

/**
 * Names a set of results, for a sentence about all of them.
 *
 * @param results - The results to name.
 * @returns Their environments, joined the way a sentence joins them.
 */
function namesOf(results: readonly EnvironmentResult[]): string {
  return results.map((result) => environmentOf(result)).join(' and ');
}

/**
 * The last lines, which are the ones a reader in a hurry reads.
 *
 * Drifting and being unreachable are said separately, because they are
 * different claims: one says the hosted schema is wrong and the other says
 * nothing here knows. Rolling them into one sentence would make the second
 * sound like the first.
 *
 * @param results - What asking each environment came to.
 * @returns The verdict over all of them.
 */
export function formatSummary(results: readonly EnvironmentResult[]): string {
  const drifted = results.filter(
    (result) => result.kind === 'checked' && hasDrifted(result.verdict),
  );
  const unreachable = results.filter((result) => result.kind === 'unreachable');
  const lines: string[] = [];
  if (drifted.length > 0) {
    lines.push(
      `${namesOf(drifted)} does not match the repository.`,
      'Applying a migration to a hosted project is a deliberate act and this command does not do it. `pnpm db:migrate --environment <name>` is that act. See tools/db-migrate/README.md.',
    );
  }
  if (unreachable.length > 0) {
    lines.push(`${namesOf(unreachable)} could not be asked, so nothing here says where it stands.`);
  }
  if (lines.length === 0) {
    return 'Every hosted project this machine could ask holds every migration the repository does.';
  }
  return lines.join('\n');
}
