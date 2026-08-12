import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseEnv } from 'node:util';

// The `.ts` extension is deliberate, and it is confined to the two build-time
// modules at the root of this package. Expo transpiles `app.config.ts` and then
// lets Node resolve whatever it imports, and Node resolves a path exactly as
// written. Everything under `src/` goes through Metro instead, which resolves
// extensionless paths the way a bundler does.
import { PRODUCTION_ENV_KEYS, readPartialPublicEnv, readPublicEnv } from './src/env-contract.ts';
import type { PartialPublicEnv, PublicEnv } from './src/env-contract.ts';

/** Where the repository root sits, relative to `apps/app`. */
const REPO_ROOT_FROM_APP = '../..';

/**
 * Reads the repository's single `.env`, when there is one.
 *
 * The repository keeps one environment file, at its root. Expo's own loading
 * reads `.env` from the project directory instead, which in this workspace is
 * `apps/app`, so the root file is read here rather than copied down. See
 * AGENTS.md, "The app's environment".
 *
 * Absent on an EAS worker, where the same values arrive as EAS environment
 * variables and are already in `process.env`.
 *
 * @param appDir - The `apps/app` directory.
 * @returns The file's variables, or nothing when there is no file.
 */
function readRepositoryEnvFile(appDir: string): Record<string, string | undefined> {
  const envFile = path.join(path.resolve(appDir, REPO_ROOT_FROM_APP), '.env');
  try {
    return parseEnv(readFileSync(envFile, 'utf8'));
  } catch {
    return {};
  }
}

/**
 * Everything a build could read, with the real environment winning over the file.
 *
 * The file is parsed rather than loaded into `process.env`. That distinction is
 * load bearing: the root `.env` also holds credentials for other tools, and
 * pushing those into this process would change which account the Expo and EAS
 * command line tools authenticate as. Reading the file must not move somebody's
 * identity out from under them.
 *
 * The real environment wins over the file, so an EAS environment variable and a
 * shell export both override what is on disk.
 *
 * @param appDir - The `apps/app` directory.
 * @returns Every name in scope, against its value.
 */
function readEnvSource(appDir: string): Record<string, string | undefined> {
  return { ...readRepositoryEnvFile(appDir), ...process.env };
}

/**
 * Resolves the public environment for a build.
 *
 * These are the development values, under the unprefixed names. The production
 * copies are `resolveProductionEnv` below, and nothing here reads them.
 *
 * @param appDir - The `apps/app` directory.
 * @param origin - Quoted in the failure message, so a reader knows which half of
 *   the contract broke.
 * @returns The validated public environment.
 * @throws {Error} When a required value is missing or malformed.
 */
export function resolveBuildEnv(appDir: string, origin: string): PublicEnv {
  return readPublicEnv(readEnvSource(appDir), origin);
}

/**
 * Resolves the production values out of the same `.env`.
 *
 * The production copies live under the `PROD_` names, and this reads only those
 * names. That is the whole of the guarantee that a production environment
 * cannot end up holding a development value: a development name is never
 * looked up, so there is nothing for a missing production value to fall back
 * to. Pointing a production build at the development database is exactly the
 * failure this shape prevents.
 *
 * A value that has not been recorded yet is left out rather than failing the
 * run, because the production project is filled in over several sittings. A
 * value that is present but malformed still fails, at the point of the mistake.
 *
 * @param appDir - The `apps/app` directory.
 * @param origin - Quoted in the failure message.
 * @returns The validated production values, under their contract names.
 * @throws {Error} When a recorded production value is malformed.
 */
export function resolveProductionEnv(appDir: string, origin: string): PartialPublicEnv {
  const source = readEnvSource(appDir);
  const candidate: Record<string, string> = {};

  for (const [key, productionKey] of Object.entries(PRODUCTION_ENV_KEYS)) {
    const value = source[productionKey];
    if (value !== undefined) {
      candidate[key] = value;
    }
  }

  return readPartialPublicEnv(candidate, origin);
}
