import process from 'node:process';
import { parseArgs } from 'node:util';

import { readRepositoryEnvFile, type RepositoryEnvFile } from '@trellis/config';

import { compareMigrations } from './drift.js';
import { readRepositoryMigrations, type RepositoryMigration } from './migrations.js';
import {
  formatRepositoryLine,
  formatResult,
  formatSummary,
  isFailure,
  type EnvironmentResult,
} from './report.js';
import { readAppliedVersions } from './supabase-cli.js';
import { readDriftTarget } from './target.js';

/** The exit code a shell reads as success. */
const SUCCESS = 0;

/** The exit code a shell reads as failure. */
const FAILURE = 1;

/**
 * Every hosted project there is, in the order they are reported.
 *
 * Development first because it is the one that has fallen behind twice, and
 * because it is the one a maintainer is nearly always asking about.
 */
const EVERY_ENVIRONMENT: readonly RepositoryEnvFile[] = ['development', 'production'];

/**
 * The values of `CI` that do not mean a continuous integration runner.
 *
 * Anything else present under that name is taken as one. GitHub Actions sets it
 * to `true` on every job.
 */
const NOT_CI = ['', 'false', '0'];

/**
 * Refuses to run on a continuous integration runner.
 *
 * This command needs the database password, and a password in a workflow is a
 * secret in a workflow. `.github/workflows/ci.yml` is deliberately built to need
 * no service and no credential, and that property is worth more than the
 * convenience of having this run there. The guard is structural rather than a
 * note in a document, for the same reason `.env` is two files rather than one
 * file with a rule about it.
 *
 * @param source - The environment to read. Defaults to the real one.
 * @throws {Error} When it is running on a runner.
 */
export function refuseInContinuousIntegration(source: NodeJS.ProcessEnv = process.env): void {
  const ci = source['CI'];
  if (ci === undefined || NOT_CI.includes(ci)) return;
  throw new Error(
    'This command reads the database password, so it does not run in continuous integration. Run it on a machine that has the repository environment files, or from a scheduled job that already holds the credential.',
  );
}

/**
 * Reads `--environment`, which narrows the run to one hosted project.
 *
 * @param argv - The process argument vector.
 * @returns The environments to ask, in report order.
 * @throws {Error} When the flag names something that is not an environment.
 */
export function chooseEnvironments(argv: readonly string[]): readonly RepositoryEnvFile[] {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: { environment: { type: 'string' } },
  });
  const named = values.environment;
  if (named === undefined) return EVERY_ENVIRONMENT;
  const found = EVERY_ENVIRONMENT.find((environment) => environment === named);
  if (found === undefined) {
    throw new Error(`--environment must be ${EVERY_ENVIRONMENT.join(' or ')}, and was ${named}.`);
  }
  return [found];
}

/**
 * Asks one hosted project where it stands.
 *
 * A project that could not be reached is an answer rather than an exception, so
 * that one unreachable project does not take the other one's answer down with
 * it. The run still fails; it fails having said everything it knows.
 *
 * @param environment - The environment to ask.
 * @param repository - The repository's own migrations, in order.
 * @param named - Whether the caller asked for this environment by name, in
 *   which case a file that records no project is a refusal rather than a skip.
 * @returns What asking it came to.
 * @throws {Error} When an environment file is filled in wrongly, or when the
 *   caller named an environment nothing is recorded for.
 */
async function askEnvironment(
  environment: RepositoryEnvFile,
  repository: readonly RepositoryMigration[],
  named: boolean,
): Promise<EnvironmentResult> {
  // The file alone, with no `process.env` merged over it. `tools/crop-publish`
  // does let a shell export win because it only ever reads the development
  // file, and here one run reads both: a single exported SUPABASE_PROJECT_REF
  // would silently point both checks at the same project and report the
  // development answer twice.
  const target = readDriftTarget(environment, readRepositoryEnvFile(environment));
  if (target === null) {
    if (named) throw new Error(`Nothing on this machine records a ${environment} project.`);
    return { kind: 'not-recorded', environment };
  }
  try {
    const applied = await readAppliedVersions(target);
    return {
      kind: 'checked',
      verdict: compareMigrations(environment, target.projectRef, repository, applied),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { kind: 'unreachable', environment, projectRef: target.projectRef, reason };
  }
}

/**
 * Says whether a hosted Supabase project has the migrations this repository holds.
 *
 * The question this answers is the one nothing anywhere was asking: a migration
 * reaches a hosted project only because a person decided to run it, so a project
 * can sit behind the repository for days while every local check stays green and
 * every merged pull request that depends on the newer schema quietly does
 * nothing. It happened twice in six days in August 2026.
 *
 * It reports and it does not repair. Applying a migration writes to a live
 * project and that stays a deliberate act.
 *
 *   pnpm db:drift
 *   pnpm db:drift --environment production
 *
 * @param argv - The process argument vector.
 * @returns The exit code, which is non-zero when any project asked is behind.
 * @throws {Error} When an argument or an environment file is wrong.
 */
export async function run(argv: readonly string[]): Promise<number> {
  refuseInContinuousIntegration();
  const environments = chooseEnvironments(argv);
  const repository = await readRepositoryMigrations();
  console.log(formatRepositoryLine(repository));

  const results: EnvironmentResult[] = [];
  for (const environment of environments) {
    // One at a time rather than together, because each one prints as it lands
    // and a reader watching two interleave cannot tell which project is which.
    const result = await askEnvironment(environment, repository, environments.length === 1);
    results.push(result);
    console.log(`\n${formatResult(result)}`);
  }

  console.log(`\n${formatSummary(results)}`);
  return results.some((result) => isFailure(result)) ? FAILURE : SUCCESS;
}
