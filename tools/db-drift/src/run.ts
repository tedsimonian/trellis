import process from 'node:process';
import { parseArgs } from 'node:util';

import {
  askWhetherProjectAnswers,
  cannotTellWarning,
  readRepositoryEnvFile,
  type RepositoryEnvFile,
} from '@trellis/config';
import {
  compareSchemas,
  readSchemaFromMigrations,
  readSchemaShape,
  type SchemaShape,
} from '@trellis/db';

import { compareMigrations } from './drift.js';
import { withHostedSql, type AskHosted } from './hosted-sql.js';
import { readRepositoryMigrations, type MigrationSource } from './migrations.js';
import { findRewrittenMigrations, readRecordedSql } from './recorded-sql.js';
import {
  formatRepositoryLine,
  formatResult,
  formatSummary,
  isFailure,
  type EnvironmentResult,
  type RewrittenAnswer,
  type SchemaAnswer,
} from './report.js';
import { listAppliedVersions, redact, withLinkedProject } from './supabase-cli.js';
import { readDriftTarget } from './target.js';

import type { DriftTarget } from './target.js';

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
 * The schema the repository's own migrations produce, or why it is not known.
 *
 * Not knowing it is survivable and is not a failure of its own. The ledger check
 * is the older half of this command and the half that runs everywhere, and a
 * repository that cannot build its own schema locally must not take that answer
 * down with it.
 */
type StatedSchema =
  | { readonly kind: 'stated'; readonly shape: SchemaShape }
  | { readonly kind: 'unknown'; readonly reason: string };

/**
 * Builds the schema the migrations produce, saying why rather than throwing.
 *
 * @returns What the migrations state, or why that could not be established.
 */
async function readStatedSchema(): Promise<StatedSchema> {
  try {
    return { kind: 'stated', shape: await readSchemaFromMigrations() };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      kind: 'unknown',
      reason: `this machine could not apply the repository's own migrations to an in-process PostgreSQL, so there is nothing to compare a project against: ${reason}`,
    };
  }
}

/**
 * Asks one hosted project what its schema holds, and what it recorded running.
 *
 * This is the half that sees the drift two agreeing ledgers hide. A generated
 * migration is rewritten in place whenever what generates it grows, so a project
 * that recorded an old version of `0001_enums.sql` as applied can never receive
 * what was added to it afterwards, and both ledgers go on agreeing for ever. On
 * 22 August 2026 the development project was missing eight Postgres types on
 * exactly those grounds and `pnpm db:drift` reported it as holding every
 * migration the repository does.
 *
 * It answers rather than throws for the reason `askEnvironment` does: a project
 * whose schema could not be read has still answered the ledger question, and
 * losing that answer would make this check cost more than it gives.
 *
 * @param workdir - A directory already linked to the project.
 * @param target - The project it is linked to.
 * @param stated - What the repository's own migrations produce.
 * @param repository - The migration files, with the SQL they hold now.
 * @returns What asking it came to.
 */
async function askSchema(
  workdir: string,
  target: DriftTarget,
  stated: StatedSchema,
  repository: readonly MigrationSource[],
): Promise<SchemaAnswer> {
  if (stated.kind === 'unknown') return { kind: 'not-asked', reason: stated.reason };
  try {
    return await withHostedSql(workdir, target, async (ask) =>
      readSchemaAnswer(ask, stated.shape, repository, target.databasePassword),
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { kind: 'not-asked', reason: redact(reason, target.databasePassword) };
  }
}

/**
 * Puts both schema questions to a project that is already answering.
 *
 * Two reads with two answers, and that separation is the point. The comparison
 * is the gap; the record of what each migration really ran is the explanation
 * for the gap and names the rewritten file behind it. A gap that has been
 * measured stays measured whether or not anything can say where those facts
 * went, so a failure to read the record leaves the comparison standing and the
 * run still fails on it. Both under one `try` instead turned a real, measured
 * drift into "the schema was not compared" and exited zero, which is the silence
 * this whole command exists to end.
 *
 * @param ask - Runs one statement against the project.
 * @param stated - What the repository's own migrations produce.
 * @param repository - The migration files, with the SQL they hold now.
 * @param password - The database password, so no reason carries it out.
 * @returns What asking it came to.
 * @throws {Error} When the schema itself could not be read, which is the half
 *   with nothing left to report.
 */
export async function readSchemaAnswer(
  ask: AskHosted,
  stated: SchemaShape,
  repository: readonly MigrationSource[],
  password: string,
): Promise<SchemaAnswer> {
  const comparison = compareSchemas(stated, await readSchemaShape(ask));
  return {
    kind: 'compared',
    comparison,
    rewritten: await askRecordings(ask, repository, password),
  };
}

/**
 * Asks a project which of its applied migrations no longer match their files.
 *
 * @param ask - Runs one statement against the project.
 * @param repository - The migration files, with the SQL they hold now.
 * @param password - The database password, so no reason carries it out.
 * @returns What reading the project's own record came to.
 */
async function askRecordings(
  ask: AskHosted,
  repository: readonly MigrationSource[],
  password: string,
): Promise<RewrittenAnswer> {
  try {
    return {
      kind: 'read',
      migrations: findRewrittenMigrations(repository, await readRecordedSql(ask)),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { kind: 'could-not-be-read', reason: redact(reason, password) };
  }
}

/**
 * Answers whether a project is provably not there, before the CLI is asked.
 *
 * A project that has been deleted answers this in milliseconds and answers the
 * Supabase CLI with a connection failure a reader then has to interpret, so
 * asking here is what turns "could not be asked" into "there is nothing to
 * ask". A lookup that did not land says nothing either way: it warns and the
 * ask goes ahead exactly as it did before, because refusing on a resolver that
 * timed out would take this command away from anybody working off the network.
 *
 * @param environment - The environment that names the project.
 * @param projectRef - The project reference that environment file holds.
 * @returns The result to report, or null to carry on and ask the project.
 */
async function goneResultFor(
  environment: RepositoryEnvFile,
  projectRef: string,
): Promise<EnvironmentResult | null> {
  const existence = await askWhetherProjectAnswers(projectRef);
  if (existence.kind === 'gone') return { kind: 'gone', environment, projectRef };
  if (existence.kind === 'cannot-tell') {
    console.warn(cannotTellWarning(projectRef, existence.reason));
  }
  return null;
}

/**
 * Asks one hosted project where it stands.
 *
 * A project that could not be reached is an answer rather than an exception, so
 * that one unreachable project does not take the other one's answer down with
 * it. The run still fails; it fails having said everything it knows. A project
 * a name server says does not exist is a fifth answer for the same reason, and
 * a sweep is the one place that refusal is reported per project rather than
 * stopping the command: this one asks and never writes, so the other project's
 * answer is still worth having.
 *
 * @param environment - The environment to ask.
 * @param repository - The repository's own migrations, in order.
 * @param stated - What the repository's own migrations produce.
 * @param named - Whether the caller asked for this environment by name, in
 *   which case a file that records no project is a refusal rather than a skip.
 * @returns What asking it came to.
 * @throws {Error} When an environment file is filled in wrongly, or when the
 *   caller named an environment nothing is recorded for.
 */
async function askEnvironment(
  environment: RepositoryEnvFile,
  repository: readonly MigrationSource[],
  stated: StatedSchema,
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
  const gone = await goneResultFor(environment, target.projectRef);
  if (gone !== null) return gone;

  try {
    // One link for both questions, so the schema this reads and the ledger it is
    // read beside are the same project over the same resolved connection.
    return await withLinkedProject(target, async (workdir) => ({
      kind: 'checked',
      verdict: compareMigrations(
        environment,
        target.projectRef,
        repository,
        listAppliedVersions(workdir, target),
      ),
      schema: await askSchema(workdir, target, stated, repository),
    }));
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
 * It asks two questions rather than one. The ledger question is which migration
 * versions a project has applied. The schema question is whether what the
 * project actually holds is what the migrations produce, which is the half two
 * agreeing ledgers cannot answer: a generated migration rewritten after a
 * project applied it leaves the version recorded and the schema short.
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
  // Built once for the whole run, because it is the same answer for every
  // project and applying twenty-odd migrations to an in-process PostgreSQL is
  // the most expensive thing this command does.
  const stated = await readStatedSchema();

  const results: EnvironmentResult[] = [];
  for (const environment of environments) {
    // One at a time rather than together, because each one prints as it lands
    // and a reader watching two interleave cannot tell which project is which.
    const result = await askEnvironment(environment, repository, stated, environments.length === 1);
    results.push(result);
    console.log(`\n${formatResult(result)}`);
  }

  console.log(`\n${formatSummary(results)}`);
  return results.some((result) => isFailure(result)) ? FAILURE : SUCCESS;
}
