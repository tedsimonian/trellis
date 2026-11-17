import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { projectRefIn, refuseAProjectThatIsGone } from '@trellis/config';

import {
  DEVELOPMENT_ENV_FILE,
  PRODUCTION_ENV_FILE,
  resolveBuildEnv,
  resolveProductionEnv,
} from '../build-env';
import { PUBLIC_ENV_KEYS } from '../src/device/env-contract';
import type { PartialPublicEnv } from '../src/device/env-contract';

// `preview` is what the `internal` profile reads, and it matches no build: decisions/0069.
const DEVELOPMENT_EAS_ENVIRONMENTS = ['development', 'preview'] as const;

const PRODUCTION_EAS_ENVIRONMENT = 'production';

// Plaintext on purpose: every value ships in the app. Never `secret`: decisions/0069.
const EAS_VISIBILITY = 'plaintext';

const APP_DIR_FROM_SCRIPT = '..';

const FAILURE = 1;

function setVariable(appDir: string, environment: string, name: string, value: string): void {
  execFileSync(
    'eas',
    [
      'env:set',
      '--non-interactive',
      '--scope',
      'project',
      '--type',
      'string',
      '--visibility',
      EAS_VISIBILITY,
      '--environment',
      environment,
      '--name',
      name,
      '--value',
      value,
    ],
    { cwd: appDir, stdio: 'inherit' },
  );
}

// A value not recorded yet is skipped, not filled from the other file: decisions/0069.
function fillEnvironment(
  appDir: string,
  environment: string,
  values: PartialPublicEnv,
  sourceFile: string,
): void {
  for (const key of PUBLIC_ENV_KEYS) {
    const value = values[key];
    if (value === undefined) {
      console.log(`skipped ${environment}: ${key} is not in ${sourceFile} yet`);
      continue;
    }
    setVariable(appDir, environment, key, value);
  }
}

/**
 * Throws when either file names a Supabase project that is gone. It runs before anything is
 * pushed, because a dead project's address would overwrite a working environment.
 */
async function refuseAProjectThatIsNotThere(
  halves: readonly (readonly [string, PartialPublicEnv])[],
): Promise<void> {
  for (const [sourceFile, values] of halves) {
    const address = values.EXPO_PUBLIC_SUPABASE_URL;
    const projectRef = address === undefined ? null : projectRefIn(address);
    if (projectRef === null) continue;
    await refuseAProjectThatIsGone(projectRef, `${sourceFile} at the repository root`);
  }
}

async function main(): Promise<void> {
  const appDir = path.resolve(__dirname, APP_DIR_FROM_SCRIPT);

  const developmentEnv = resolveBuildEnv(appDir, `the repository ${DEVELOPMENT_ENV_FILE}`);
  const productionEnv = resolveProductionEnv(appDir, `the repository ${PRODUCTION_ENV_FILE}`);

  await refuseAProjectThatIsNotThere([
    [DEVELOPMENT_ENV_FILE, developmentEnv],
    [PRODUCTION_ENV_FILE, productionEnv],
  ]);

  for (const environment of DEVELOPMENT_EAS_ENVIRONMENTS) {
    fillEnvironment(appDir, environment, developmentEnv, DEVELOPMENT_ENV_FILE);
  }

  // Second, so a production half that is not ready cannot stop the development half.
  fillEnvironment(appDir, PRODUCTION_EAS_ENVIRONMENT, productionEnv, PRODUCTION_ENV_FILE);
}

// `.catch` and not a top-level `await`: `tsx` loads this file as CommonJS.
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = FAILURE;
});
