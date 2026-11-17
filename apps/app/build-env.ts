import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseEnv } from 'node:util';

// The `.ts` extension is required: Node resolves these imports as written (decisions/0068).
import { EAS_COMMIT_ENV_KEY } from './src/device/build-identity.ts';
import { readPartialPublicEnv, readPublicEnv } from './src/device/env-contract.ts';
import type { PartialPublicEnv, PublicEnv } from './src/device/env-contract.ts';

const REPO_ROOT_FROM_APP = '../..';

export const DEVELOPMENT_ENV_FILE = '.env';

export const PRODUCTION_ENV_FILE = '.env.production';

/**
 * Parses an env file at the repository root, or answers undefined when there is no file, which is
 * not the same as an empty one.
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
 * Reads the public build values from the repository `.env`, with the real environment laid over
 * it. The file is parsed and never loaded into `process.env`, because it also holds credentials
 * for other tools, and loading them would change the account Expo and EAS sign in as.
 */
export function resolveBuildEnv(appDir: string, origin: string): PublicEnv {
  const source = { ...readRepositoryEnvFile(appDir, DEVELOPMENT_ENV_FILE), ...process.env };
  return readPublicEnv(source, origin);
}

/**
 * Reads the public production values from `.env.production` alone, so neither `.env` nor a shell
 * export reaches production. With no file, as on an EAS worker, it reads `process.env`.
 */
export function resolveProductionEnv(appDir: string, origin: string): PartialPublicEnv {
  const source = readRepositoryEnvFile(appDir, PRODUCTION_ENV_FILE) ?? process.env;
  return readPartialPublicEnv(source, origin);
}

/**
 * Reads the commit EAS sets on its build workers, or null anywhere else, so an over-the-air update
 * carries no commit of its own. It never reads the env files, where a developer could name a
 * commit no build was made from.
 */
export function resolveBuildCommit(): string | null {
  // Bound to a record first: a dynamic read of `process.env` is typed `any` here.
  const environment: Record<string, string | undefined> = process.env;
  return environment[EAS_COMMIT_ENV_KEY] ?? null;
}
