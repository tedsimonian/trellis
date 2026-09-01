import {
  argument,
  readRepositoryEnvFile,
  refuseAProjectThatIsGone,
  REPOSITORY_ENV_FILE_NAMES,
} from '@trellis/config';
import {
  compareMigrations,
  formatVerdict,
  hasDrifted,
  listAppliedVersions,
  readDriftTarget,
  readRepositoryMigrations,
  refuseInContinuousIntegration,
  withLinkedProject,
  type DriftTarget,
  type DriftVerdict,
  type RepositoryMigration,
} from '@trellis/db-drift';

import { pushMigrations, stageMigrations } from './push.js';
import { chooseEnvironment } from './target.js';

/** The exit code a shell reads as success. */
const SUCCESS = 0;

/** The exit code a shell reads as failure. */
const FAILURE = 1;

/**
 * Says which project is about to be written to, and refuses a different one.
 *
 * The same guard `pnpm crops:publish` carries, for the same reason: this writes
 * to a live project, the environment file decides which, and a person should be
 * able to state which project they meant and be refused rather than obeyed when
 * the file disagrees. It matters more rather than less: read on 1 September
 * 2026, `.env` names the database every installed build reads, so a mis-set
 * file no longer fails safe into a project nobody was reading.
 *
 * @param target - The project the environment file named.
 * @param expected - The reference the caller stated, if they stated one.
 * @throws {Error} When the caller named a different project.
 */
function checkExpectedProject(target: DriftTarget, expected: string | undefined): void {
  if (expected === undefined || expected === target.projectRef) return;
  throw new Error(
    `--expect-project-ref is ${expected} and ${REPOSITORY_ENV_FILE_NAMES[target.environment]} names ${target.projectRef}. Nothing was written.`,
  );
}

/**
 * Reads how a project stands, inside a directory already linked to it.
 *
 * @param workdir - The linked directory.
 * @param target - The project it is linked to.
 * @param repository - The repository's own migrations, in order.
 * @returns Where the two disagree.
 * @throws {Error} When the project refuses to answer.
 */
function readVerdict(
  workdir: string,
  target: DriftTarget,
  repository: readonly RepositoryMigration[],
): DriftVerdict {
  const applied = listAppliedVersions(workdir, target);
  return compareMigrations(target.environment, target.projectRef, repository, applied);
}

/**
 * Applies what is missing and then proves the project holds it.
 *
 * The proof is the same reader `pnpm db:drift` uses, asked again over the same
 * connection: the project's own record of what it has applied, compared against
 * the files on disk. That is a stronger claim than the push reporting success,
 * because it re-derives the answer from what the project holds rather than from
 * what the write said it did.
 *
 * @param workdir - The linked directory.
 * @param target - The project being written to.
 * @param repository - The repository's own migrations, in order.
 * @param before - How the project stood before anything was applied.
 * @returns The exit code.
 * @throws {Error} When the push or either read fails.
 */
async function applyAndProve(
  workdir: string,
  target: DriftTarget,
  repository: readonly RepositoryMigration[],
  before: DriftVerdict,
): Promise<number> {
  await stageMigrations(workdir);
  console.log(`\nApplying ${before.missing.length} migration(s) to ${target.projectRef}.\n`);
  console.log(pushMigrations(workdir, target));

  const after = readVerdict(workdir, target, repository);
  console.log(`\nAsked again, over the same connection:\n${formatVerdict(after)}`);
  if (hasDrifted(after)) {
    console.error('\nThe project still does not match the repository. Nothing here can say why.');
    return FAILURE;
  }
  console.log('\nEvery migration this repository holds is applied to it.');
  return SUCCESS;
}

/**
 * Decides what to do about one project, having linked to it.
 *
 * @param workdir - The linked directory.
 * @param target - The project.
 * @param repository - The repository's own migrations, in order.
 * @param dryRun - Whether the caller asked to be told and not obeyed.
 * @returns The exit code.
 * @throws {Error} When the push or either read fails.
 */
async function catchUpProject(
  workdir: string,
  target: DriftTarget,
  repository: readonly RepositoryMigration[],
  dryRun: boolean,
): Promise<number> {
  const before = readVerdict(workdir, target, repository);
  console.log(`\n${formatVerdict(before)}`);
  if (!hasDrifted(before)) return SUCCESS;
  if (before.unknown.length > 0) {
    console.error(
      '\nRefusing to apply anything. The project holds versions this repository does not, so what it has is not an older copy of this schema and catching it up is not what it needs.',
    );
    return FAILURE;
  }

  // Nothing lists the migrations again here. `formatVerdict` above already
  // named every one of them, in the order they apply, in the same words
  // `pnpm db:drift` uses, and a second copy of that list under a different
  // heading is a second thing a reader has to check agrees with the first.
  if (dryRun) {
    console.log('\n--dry-run, so nothing was applied.');
    return SUCCESS;
  }
  return applyAndProve(workdir, target, repository, before);
}

/**
 * Applies this repository's migrations to one hosted Supabase project.
 *
 * The answer to the question `pnpm db:drift` leaves open. That command says
 * whether a hosted project is behind and deliberately repairs nothing; this one
 * is how it catches up, and it is the whole of how a hosted project gets its
 * schema. Before it existed, that was recorded nowhere, and the production
 * project sat empty for six days while an hourly job failed against it.
 *
 * It names one environment and never both. A sweep is right for a question and
 * wrong for a write: which project is being written to has to be a thing the
 * person running it typed.
 *
 *   pnpm db:migrate --environment production --dry-run
 *   pnpm db:migrate --environment production
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 * @throws {Error} When an argument or an environment file is wrong, or when the
 *   project cannot be reached.
 */
export async function run(argv: readonly string[]): Promise<number> {
  refuseInContinuousIntegration();
  const environment = chooseEnvironment(argv);
  const dryRun = argv.includes('--dry-run');

  const file = REPOSITORY_ENV_FILE_NAMES[environment];
  const target = readDriftTarget(environment, readRepositoryEnvFile(environment));
  if (target === null) {
    throw new Error(
      `${file} at the repository root names no SUPABASE_PROJECT_REF, so there is no ${environment} project on this machine to apply anything to.`,
    );
  }
  checkExpectedProject(target, argument('expect-project-ref', argv));
  // Before anything is read from the project and long before anything is
  // written to it. The environment files are not in git, so no merged change
  // can correct the copy on somebody's machine, and this is what stands between
  // a stale file and a run aimed at a project that is not there.
  await refuseAProjectThatIsGone(target.projectRef, `${file} at the repository root`);

  const repository = await readRepositoryMigrations();
  console.log(
    `The repository holds ${repository.length} migrations. ${environment} is ${target.projectRef}, from ${file}.`,
  );

  return withLinkedProject(target, (workdir) =>
    catchUpProject(workdir, target, repository, dryRun),
  );
}
