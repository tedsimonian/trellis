import { execFileSync } from 'node:child_process';
import path from 'node:path';

import {
  DEVELOPMENT_ENV_FILE,
  PRODUCTION_ENV_FILE,
  resolveBuildEnv,
  resolveProductionEnv,
} from '../build-env';
import { PUBLIC_ENV_KEYS } from '../src/env-contract';
import type { PartialPublicEnv } from '../src/env-contract';

/**
 * The EAS environments filled from the repository's `.env`.
 *
 * `development` is what the development client on the phone reads, and
 * `preview` is what the `e2e-test` build profile reads. They are separate
 * environments so that a value which does differ later has somewhere to differ.
 *
 * `preview` is the one name left in this product that does not match a build,
 * and it is not one this repository can rename. An EAS environment is a store
 * of values rather than a build: EAS gives every project `development`,
 * `preview` and `production`, and naming a fourth is an Enterprise or
 * Production plan feature this project does not use. It held the values of the
 * staging lane that was retired on 31 August 2026, and it holds the
 * end-to-end APK's alone now.
 *
 * A build fails outright when its environment is empty, because `app.config.ts`
 * validates the environment before it returns a config. So an environment that
 * is never used still has to be filled.
 */
const DEVELOPMENT_EAS_ENVIRONMENTS = ['development', 'preview'] as const;

/**
 * The one EAS environment that takes the production values.
 *
 * What the `production` build profile reads, against the production Supabase
 * project. Its values come from `.env.production` and from nowhere else, and
 * that separation is kept even though the two files carry the same values
 * today: since 31 August 2026 local work points at the production Supabase
 * project, so `.env` and `.env.production` hold the same address and the same
 * publishable key. Reading them apart costs nothing and is what leaves the two
 * halves somewhere to diverge the day a second project exists again.
 */
const PRODUCTION_EAS_ENVIRONMENT = 'production';

/**
 * How EAS should treat these values, in every environment, production included.
 *
 * `plaintext`, deliberately. Every one of them ships inside the installed app,
 * so marking them `secret` would hide them from the person maintaining the
 * project without hiding them from anybody holding the app. It would also stop
 * EAS printing them back, which is how a wrong value gets spotted. Do not
 * "fix" this to `secret` or `sensitive`. The values that are genuinely secret
 * are not in this list at all: `src/env-contract.ts` is the allow list, and it
 * declares only the Supabase address, its publishable key and the Google client
 * identifiers.
 */
const EAS_VISIBILITY = 'plaintext';

/** Where `apps/app` sits, relative to this file's directory. */
const APP_DIR_FROM_SCRIPT = '..';

/**
 * Sets one variable in one EAS environment.
 *
 * One call per environment rather than one call carrying every environment, so
 * a failure names the environment that refused it.
 *
 * @param appDir - The `apps/app` directory, which is where eas.json is and so
 *   where `eas` has to run.
 * @param environment - The EAS environment to write into.
 * @param name - The variable name, which is always a key of the contract.
 * @param value - The value to store.
 */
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

/**
 * Fills one EAS environment, skipping anything that has not been recorded yet.
 *
 * A value the contract marks optional and the file does not carry is skipped
 * rather than failing the run, and is picked up on the next run once it exists.
 * `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` is the one in that position for
 * development, and the production half is filled in over several sittings.
 *
 * @param appDir - The `apps/app` directory.
 * @param environment - The EAS environment to write into.
 * @param values - The validated values for that environment.
 * @param sourceFile - The repository file those values were read from, so a
 *   skip message names the file the reader has to go and add the line to. Both
 *   files carry the same names, so the file is the only thing that tells a
 *   reader which of the two is short.
 */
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
 * Copies the public half of the repository's environment files up to EAS, into
 * every environment a build profile can name.
 *
 * Neither file is in git, so an EAS worker has no way to read one. This is the
 * sync that closes that gap, and it sends exactly what `src/env-contract.ts`
 * declares: the schema strips everything else, so a secret sitting in the same
 * file cannot travel with them.
 *
 * Two files, one per environment, carrying the same names. Read on 1 September
 * 2026 they name different projects: `.env` names the development project and
 * `.env.production` names one that is not there. `.env` fills `development`
 * and `preview`; `.env.production` fills `production` alone, and is read on
 * its own so that
 * neither `.env` nor a shell export can reach it. A production value that is
 * missing is skipped rather than filled in from the other file, which is what
 * keeps that reading honest the day the two stop agreeing.
 *
 * Run it after any change to those values. `eas env:set` is create-or-update,
 * so running it twice is harmless.
 */
function main(): void {
  // Resolved from this file rather than from the working directory, so it does
  // not matter whether the script was started from the repository root or from
  // `apps/app`.
  const appDir = path.resolve(__dirname, APP_DIR_FROM_SCRIPT);

  const developmentEnv = resolveBuildEnv(appDir, `the repository ${DEVELOPMENT_ENV_FILE}`);
  for (const environment of DEVELOPMENT_EAS_ENVIRONMENTS) {
    fillEnvironment(appDir, environment, developmentEnv, DEVELOPMENT_ENV_FILE);
  }

  // Second, so a production half that is not ready yet cannot stop the
  // development half being pushed.
  const productionEnv = resolveProductionEnv(appDir, `the repository ${PRODUCTION_ENV_FILE}`);
  fillEnvironment(appDir, PRODUCTION_EAS_ENVIRONMENT, productionEnv, PRODUCTION_ENV_FILE);
}

main();
