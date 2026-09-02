import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseEnv } from 'node:util';

// The `.ts` extension is deliberate, and it is confined to the two build-time
// modules at the root of this package. Expo transpiles `app.config.ts` and then
// lets Node resolve whatever it imports, and Node resolves a path exactly as
// written. Everything under `src/` goes through Metro instead, which resolves
// extensionless paths the way a bundler does.
import { EAS_COMMIT_ENV_KEY } from './src/build-identity.ts';
import { readPartialPublicEnv, readPublicEnv } from './src/env-contract.ts';
import type { PartialPublicEnv, PublicEnv } from './src/env-contract.ts';

/** Where the repository root sits, relative to `apps/app`. */
const REPO_ROOT_FROM_APP = '../..';

/**
 * The file at the repository root that holds the development values.
 *
 * Exported so the sync to EAS names the same file this module reads rather
 * than repeating it.
 */
export const DEVELOPMENT_ENV_FILE = '.env';

/**
 * The file at the repository root that holds the production values.
 *
 * It carries the same names as the development file. That is the point: the
 * file a value sits in is what says which environment it belongs to, and
 * nothing else does.
 */
export const PRODUCTION_ENV_FILE = '.env.production';

/**
 * Reads one of the repository's environment files, when there is one.
 *
 * The repository keeps its environment files at its root. Expo's own loading
 * reads `.env` from the project directory instead, which in this workspace is
 * `apps/app`, so the root files are read here rather than copied down. See
 * AGENTS.md, "The app's environment".
 *
 * Absent on an EAS worker, where there is no repository at all and the values
 * arrive as EAS environment variables. That case is told apart by the return
 * value: nothing at all means there was no file, which is not the same as a
 * file that is present and empty.
 *
 * @param appDir - The `apps/app` directory.
 * @param fileName - Which of the two files to read.
 * @returns The file's variables, or nothing when there is no such file.
 */
function readRepositoryEnvFile(
  appDir: string,
  fileName: string,
): Record<string, string | undefined> | undefined {
  const envFile = path.join(path.resolve(appDir, REPO_ROOT_FROM_APP), fileName);
  try {
    return parseEnv(readFileSync(envFile, 'utf8'));
  } catch {
    return undefined;
  }
}

/**
 * Resolves the public environment for a build.
 *
 * These are the development values, from `.env`, with the real environment over
 * the top: an EAS environment variable and a shell export both override what is
 * on disk, which is the behaviour a developer expects.
 *
 * The file is parsed rather than loaded into `process.env`. That distinction is
 * load bearing: `.env` also holds credentials for other tools, and pushing
 * those into this process would change which account the Expo and EAS command
 * line tools authenticate as. Reading the file must not move somebody's
 * identity out from under them.
 *
 * The production values are `resolveProductionEnv` below, and nothing here
 * reads them.
 *
 * @param appDir - The `apps/app` directory.
 * @param origin - Quoted in the failure message, so a reader knows which half of
 *   the contract broke.
 * @returns The validated public environment.
 * @throws {Error} When a required value is missing or malformed.
 */
export function resolveBuildEnv(appDir: string, origin: string): PublicEnv {
  const source = { ...readRepositoryEnvFile(appDir, DEVELOPMENT_ENV_FILE), ...process.env };
  return readPublicEnv(source, origin);
}

/**
 * Resolves the production values, out of `.env.production` alone.
 *
 * Both files carry the same names, so the file a value sits in is what says
 * which environment it belongs to. When `.env.production` is there it is the
 * only thing read: `.env` is not merged under it, and neither is `process.env`,
 * so a developer with `EXPO_PUBLIC_SUPABASE_URL` exported in their shell for
 * local work cannot reach the production environment.
 *
 * That was the whole guarantee that a production build could not silently point
 * at a development database, and it is not one today: there is one database,
 * both files name it, all three EAS environments name it, and every build
 * profile reads one of those environments, so a production build reads the same
 * project local work does. AGENTS.md, under "One database", is where that
 * project is named. The shape is kept because it is what leaves the two halves
 * somewhere to diverge and something that would show it, which is also why
 * `scripts/push-eas-env.ts` skips a missing production value rather than
 * filling it in from `.env`.
 *
 * When there is no `.env.production` there is no repository either, which is
 * the EAS worker case, and the values arrive as EAS environment variables. So
 * `process.env` is read instead, and there is no file for it to be crossed
 * with.
 *
 * A value that has not been recorded yet is left out rather than failing the
 * run, because `.env.production` is filled in over several sittings. A
 * value that is present but malformed still fails, at the point of the mistake.
 *
 * @param appDir - The `apps/app` directory.
 * @param origin - Quoted in the failure message.
 * @returns The validated production values, under their contract names.
 * @throws {Error} When a recorded production value is malformed.
 */
export function resolveProductionEnv(appDir: string, origin: string): PartialPublicEnv {
  const source = readRepositoryEnvFile(appDir, PRODUCTION_ENV_FILE) ?? process.env;
  return readPartialPublicEnv(source, origin);
}

/**
 * Which commit this build is being made from, where a build worker said so.
 *
 * EAS sets `EAS_BUILD_GIT_COMMIT_HASH` on every build it runs and nothing sets
 * it anywhere else, so this answers null on a developer's machine, which is
 * what the Account screen states rather than papering over. Read here rather
 * than in `app.config.ts` for the reason everything else in this file is: the
 * environment is read in one place.
 *
 * Deliberately not read out of the repository's own environment files. The
 * commit is a fact about the build rather than a value somebody configures, and
 * a name a developer could set on their own machine would be a way to publish a
 * commit no build was ever made from.
 *
 * @returns The full commit hash, or null where nothing recorded one.
 */
export function resolveBuildCommit(): string | null {
  // Bound to a record first, because a dynamic read of `process.env` is typed
  // `any` in this program and an `any` is not something to hand a screen.
  const environment: Record<string, string | undefined> = process.env;
  return environment[EAS_COMMIT_ENV_KEY] ?? null;
}
