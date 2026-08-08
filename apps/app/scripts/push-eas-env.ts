import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { resolveBuildEnv } from '../build-env';
import { PUBLIC_ENV_KEYS } from '../src/env-contract';

/**
 * The EAS environments the build profiles read, per eas.json.
 *
 * All three take the same values, because all three are the same app talking to
 * the same Supabase project: nothing here distinguishes a preview build from a
 * production one. They are separate environments so that a value which does
 * differ later, such as a staging Supabase project, has somewhere to differ.
 *
 * A build fails outright when its environment is empty, because `app.config.ts`
 * validates the environment before it returns a config. So an environment that
 * is never used still has to be filled.
 */
const EAS_ENVIRONMENTS = ['development', 'preview', 'production'] as const;

/**
 * How EAS should treat these values.
 *
 * `plaintext`, deliberately. Every one of them ships inside the APK, so marking
 * them secret would hide them from the person maintaining the project without
 * hiding them from anybody holding the app. The values that are genuinely
 * secret are not in this list at all.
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
 * Copies the public half of the repository's `.env` up to EAS, into every
 * environment a build profile can name.
 *
 * The repository keeps one `.env` and it is not in git, so an EAS worker has no
 * way to read it. This is the sync that closes that gap, and it sends exactly
 * what `src/env-contract.ts` declares: the schema strips everything else, so a
 * secret sitting in the same file cannot travel with them.
 *
 * A value the contract marks optional and the file does not carry is skipped
 * rather than failing the run, and is picked up on the next run once it exists.
 * `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` is the one in that position today.
 *
 * Run it after any change to those values. `eas env:set` is create-or-update,
 * so running it twice is harmless.
 */
function main(): void {
  // Resolved from this file rather than from the working directory, so it does
  // not matter whether the script was started from the repository root or from
  // `apps/app`.
  const appDir = path.resolve(__dirname, APP_DIR_FROM_SCRIPT);
  const publicEnv = resolveBuildEnv(appDir, 'the repository .env');

  for (const key of PUBLIC_ENV_KEYS) {
    const value = publicEnv[key];
    if (value === undefined) {
      console.log(`skipped ${key}, which is not set yet`);
      continue;
    }
    for (const environment of EAS_ENVIRONMENTS) {
      setVariable(appDir, environment, key, value);
    }
  }
}

main();
