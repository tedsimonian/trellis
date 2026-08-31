import process from 'node:process';

import { readRepositoryEnvFile } from '@trellis/config';

/**
 * The three names this tool reads, and the only three it will ever read.
 *
 * All three are read from the repository's `.env`. The same three names live in
 * a separate file, `.env.production`, which this command never opens, and
 * `apps/app/build-env.ts` still reads that file on its own, so the per-file
 * shape survives. It is no longer a separation between two projects: local work
 * has pointed at the production Supabase project since 31 August 2026, so a run
 * from a maintainer's own machine reaches the live catalogue whichever file the
 * values came from.
 *
 * `--expect-project-ref` is what does the work now, and it is the only thing
 * left that does. A mis-set `.env` used to fail safe into a project nobody was
 * reading; there is no second project to land in any more, so the flag is the
 * whole of the check that a run writes where it was meant to.
 */
const PROJECT_REF_NAME = 'SUPABASE_PROJECT_REF';
const URL_NAME = 'SUPABASE_URL';
const SECRET_KEY_NAME = 'SUPABASE_SECRET_KEY';

/**
 * What a Supabase project reference looks like.
 *
 * Twenty lower-case letters, which is what the dashboard URL carries and what
 * the address below is built from. Checked so that a half-filled `.env` fails
 * here rather than at the first request against a host that does not exist.
 */
const PROJECT_REF_PATTERN = /^[a-z]{20}$/;

/**
 * The address every Supabase project answers on.
 *
 * @param projectRef - The project reference.
 * @returns The address that reference must have.
 */
function addressFor(projectRef: string): string {
  return `https://${projectRef}.supabase.co`;
}

/**
 * The prefix of a Supabase secret key.
 *
 * An allow list rather than a check that the publishable key was not pasted in
 * by mistake, because the failure a blocklist would miss is the expensive one:
 * a key this tool cannot write with produces a permission error per table
 * rather than one message saying which key is wrong.
 */
const SECRET_KEY_PREFIX = 'sb_secret_';

/** Where this command writes, once the environment has been checked. */
export interface PublishTarget {
  readonly projectRef: string;
  readonly url: string;
  readonly secretKey: string;
}

/**
 * Checks a set of environment values and turns them into a target.
 *
 * Separated from the reading above so the guards can be tested without an
 * environment to arrange, which matters because they are the only thing
 * standing between this command and the wrong project.
 *
 * @param source - The environment to read.
 * @param expectedProjectRef - When given, the reference the caller believes it
 *   is writing to. The run is refused unless the environment names the same
 *   one, which is what lets a script pin its target rather than trusting
 *   whatever `.env` happens to hold.
 * @returns The address and key to write with.
 * @throws {Error} When a value is missing, malformed, or disagrees with another.
 */
export function checkPublishTarget(
  source: Readonly<Record<string, string | undefined>>,
  expectedProjectRef?: string,
): PublishTarget {
  const projectRef = source[PROJECT_REF_NAME];
  if (projectRef === undefined || !PROJECT_REF_PATTERN.test(projectRef)) {
    throw new Error(
      `${PROJECT_REF_NAME} must be a Supabase project reference, which is twenty lower-case letters. Fill it in at the repository root, in .env.`,
    );
  }

  if (expectedProjectRef !== undefined && expectedProjectRef !== projectRef) {
    throw new Error(
      `Refusing to publish. --expect-project-ref says ${expectedProjectRef} and ${PROJECT_REF_NAME} says ${projectRef}.`,
    );
  }

  const url = source[URL_NAME];
  if (url !== addressFor(projectRef)) {
    throw new Error(
      `${URL_NAME} is ${url ?? 'unset'}, which is not the address of project ${projectRef}. The two name different projects, so one of them is wrong.`,
    );
  }

  const secretKey = source[SECRET_KEY_NAME];
  if (secretKey?.startsWith(SECRET_KEY_PREFIX) !== true) {
    throw new Error(
      `${SECRET_KEY_NAME} must be the project's secret key, which begins ${SECRET_KEY_PREFIX}. The publishable key cannot write to the crop tables.`,
    );
  }

  return { projectRef, url, secretKey };
}

/**
 * Resolves the project this run will write to, from the repository's `.env`.
 *
 * The real environment wins over the file, so a shell export can point one run
 * somewhere else without editing anything.
 *
 * @param expectedProjectRef - Passed through to `checkPublishTarget`.
 * @returns The address and key to write with.
 * @throws {Error} When a value is missing, malformed, or disagrees with another.
 */
export function resolvePublishTarget(expectedProjectRef?: string): PublishTarget {
  return checkPublishTarget({ ...readRepositoryEnvFile(), ...process.env }, expectedProjectRef);
}
