import { REPOSITORY_ENV_FILE_NAMES, type RepositoryEnvFile } from '@trellis/config';

/**
 * The three names this command reads out of an environment file.
 *
 * The first two are what it cannot run without. The two addresses are read only
 * to be checked against the reference, because the whole worth of the answer
 * rests on it being about the project the app actually talks to: a file naming
 * one project in its reference and another in its address would have this
 * command report confidently about the wrong database.
 */
const PROJECT_REF_NAME = 'SUPABASE_PROJECT_REF';
const PASSWORD_NAME = 'SUPABASE_DB_PASSWORD';

/**
 * The address names checked against the reference, when they are there.
 *
 * `SUPABASE_URL` is what the tools on this machine read and
 * `EXPO_PUBLIC_SUPABASE_URL` is what ships inside the installed app, so a
 * disagreement in either one means the reference below is not the project being
 * asked about. Absence is not a failure: a file filled in for server-side work
 * alone is a legitimate file, and refusing over a name this command does not
 * need would fail the run for a reason that has nothing to do with drift.
 */
const ADDRESS_NAMES = ['SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_URL'] as const;

/**
 * What a Supabase project reference looks like.
 *
 * Twenty lower-case letters, which is what the dashboard URL carries and what
 * the address below is built from. The same shape `tools/crop-publish` checks,
 * and for the same reason: a half-filled file should fail here rather than at
 * the first request against a host that does not exist.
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

/** One hosted project, and what is needed to ask it what it has applied. */
export interface DriftTarget {
  /** Which of the repository's two environment files this came out of. */
  readonly environment: RepositoryEnvFile;
  /** The Supabase project reference. Not a secret: it is half of the project's public address. */
  readonly projectRef: string;
  /** The database password. Never printed, and never put on a command line. */
  readonly databasePassword: string;
}

/**
 * Checks the project reference, which the command cannot run without.
 *
 * @param value - Whatever the environment file holds under that name.
 * @param file - The file it was read from, so a message names where to go.
 * @returns The reference.
 * @throws {Error} When it is absent or is not a project reference.
 */
function checkProjectRef(value: string | undefined, file: string): string {
  if (value === undefined || !PROJECT_REF_PATTERN.test(value)) {
    throw new Error(
      `${PROJECT_REF_NAME} in ${file} must be a Supabase project reference, which is twenty lower-case letters.`,
    );
  }
  return value;
}

/**
 * Checks the database password, which the command cannot run without.
 *
 * The value itself is never quoted back, here or anywhere else.
 *
 * @param value - Whatever the environment file holds under that name.
 * @param file - The file it was read from, so a message names where to go.
 * @returns The password.
 * @throws {Error} When it is absent or empty.
 */
function checkPassword(value: string | undefined, file: string): string {
  if (value === undefined || value === '') {
    throw new Error(
      `${PASSWORD_NAME} in ${file} is empty. It is the database password set when the project was created, and the Supabase CLI cannot connect without it.`,
    );
  }
  return value;
}

/**
 * Checks one address against the reference, when the file carries that address.
 *
 * @param name - The environment name being checked.
 * @param value - Whatever the environment file holds under it, if anything.
 * @param projectRef - The reference the file names.
 * @param file - The file both were read from.
 * @throws {Error} When the address names a different project.
 */
function checkAddress(
  name: string,
  value: string | undefined,
  projectRef: string,
  file: string,
): void {
  if (value === undefined || value === addressFor(projectRef)) return;
  throw new Error(
    `${file} disagrees with itself: ${PROJECT_REF_NAME} names ${projectRef} and ${name} is ${value}. One of them is wrong, and until that is settled this command cannot say which project it would be reporting on.`,
  );
}

/**
 * Reads one environment file into a target, or answers that it holds no project.
 *
 * Absence and malformation are deliberately not the same answer. A file that
 * names no project at all has simply not been filled in on this machine, which
 * is the ordinary state of `.env.production` in a worktree, and a sweep reports
 * it and carries on. A file that names a project and gets some part of it wrong
 * is a mistake, and it stops the run wherever it is found. That is the same
 * rule `apps/app/scripts/push-eas-env.ts` applies to the values it sends up.
 *
 * @param environment - Which of the two environments this file describes.
 * @param source - The variables read out of that file.
 * @returns The target, or null when the file names no project.
 * @throws {Error} When the file names a project and something about it is wrong.
 */
export function readDriftTarget(
  environment: RepositoryEnvFile,
  source: Readonly<Record<string, string | undefined>>,
): DriftTarget | null {
  const file = REPOSITORY_ENV_FILE_NAMES[environment];
  const stated = source[PROJECT_REF_NAME];
  if (stated === undefined || stated === '') return null;

  const projectRef = checkProjectRef(stated, file);
  for (const name of ADDRESS_NAMES) checkAddress(name, source[name], projectRef, file);
  return {
    environment,
    projectRef,
    databasePassword: checkPassword(source[PASSWORD_NAME], file),
  };
}
