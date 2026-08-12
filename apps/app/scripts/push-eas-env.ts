import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { resolveBuildEnv, resolveProductionEnv } from '../build-env';
import { PRODUCTION_ENV_KEYS, PUBLIC_ENV_KEYS } from '../src/env-contract';
import type { PartialPublicEnv, PublicEnv } from '../src/env-contract';

/**
 * The EAS environments that take the development values.
 *
 * Both are the development pipeline, so both hold the same thing. `development`
 * is what the development client on the phone reads, and `preview` is what a
 * push to `develop` builds and updates. They are separate environments so that
 * a value which does differ later has somewhere to differ.
 *
 * A build fails outright when its environment is empty, because `app.config.ts`
 * validates the environment before it returns a config. So an environment that
 * is never used still has to be filled.
 */
const DEVELOPMENT_EAS_ENVIRONMENTS = ['development', 'preview'] as const;

/**
 * The one EAS environment that takes the production values.
 *
 * What a push to `main` builds and updates, against the production Supabase
 * project. Nothing from the development half reaches it: its values come from
 * the `PROD_` names and from nowhere else.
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
 * @param sourceKeyFor - Names the `.env` key a value comes from, so a skip
 *   message names the line the reader has to go and add.
 */
function fillEnvironment(
  appDir: string,
  environment: string,
  values: PartialPublicEnv,
  sourceKeyFor: (key: keyof PublicEnv) => string,
): void {
  for (const key of PUBLIC_ENV_KEYS) {
    const value = values[key];
    if (value === undefined) {
      console.log(`skipped ${environment}: ${sourceKeyFor(key)} is not set yet`);
      continue;
    }
    setVariable(appDir, environment, key, value);
  }
}

/**
 * Copies the public half of the repository's `.env` up to EAS, into every
 * environment a build profile can name.
 *
 * The repository keeps one `.env` and it is not in git, so an EAS worker has no
 * way to read it. This is the sync that closes that gap, and it sends exactly
 * what `src/env-contract.ts` declares: the schema strips everything else, so a
 * secret sitting in the same file cannot travel with them.
 *
 * One `.env` describes both environments. The unprefixed names are development
 * and fill `development` and `preview`; the `PROD_` names are production and
 * fill `production` alone. A production value that is missing is skipped, never
 * filled in from its development counterpart, because that would point a
 * production build at the development database and nothing downstream would
 * say so.
 *
 * Run it after any change to those values. `eas env:set` is create-or-update,
 * so running it twice is harmless.
 */
function main(): void {
  // Resolved from this file rather than from the working directory, so it does
  // not matter whether the script was started from the repository root or from
  // `apps/app`.
  const appDir = path.resolve(__dirname, APP_DIR_FROM_SCRIPT);

  const developmentEnv = resolveBuildEnv(appDir, 'the repository .env');
  for (const environment of DEVELOPMENT_EAS_ENVIRONMENTS) {
    fillEnvironment(appDir, environment, developmentEnv, (key) => key);
  }

  // Second, so a production half that is not ready yet cannot stop the
  // development half being pushed.
  // The failure message names the contract key, because that is what the schema
  // sees. The origin says how to get back to the line in the file.
  const productionEnv = resolveProductionEnv(
    appDir,
    'the repository .env, where EXPO_PUBLIC_X below is the PROD_X line',
  );
  fillEnvironment(
    appDir,
    PRODUCTION_EAS_ENVIRONMENT,
    productionEnv,
    (key) => PRODUCTION_ENV_KEYS[key],
  );
}

main();
