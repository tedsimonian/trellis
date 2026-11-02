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

// Undefined when there is no file, which is not the same as an empty one.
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

// Parsed, never loaded into `process.env`, so Expo and EAS keep their login: decisions/0068.
export function resolveBuildEnv(appDir: string, origin: string): PublicEnv {
  const source = { ...readRepositoryEnvFile(appDir, DEVELOPMENT_ENV_FILE), ...process.env };
  return readPublicEnv(source, origin);
}

// Reads `.env.production` alone; off a worker there is no file and `process.env` is read: decisions/0068.
export function resolveProductionEnv(appDir: string, origin: string): PartialPublicEnv {
  const source = readRepositoryEnvFile(appDir, PRODUCTION_ENV_FILE) ?? process.env;
  return readPartialPublicEnv(source, origin);
}

// Null off an EAS worker, and never read from the env files: decisions/0068.
export function resolveBuildCommit(): string | null {
  // Bound to a record first: a dynamic read of `process.env` is typed `any` here.
  const environment: Record<string, string | undefined> = process.env;
  return environment[EAS_COMMIT_ENV_KEY] ?? null;
}
