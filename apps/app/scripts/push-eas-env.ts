import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { projectRefIn, refuseAProjectThatIsGone } from '@trellis/config';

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
 * `preview` is what the `e2e-test` and `internal` build profiles both read.
 * They are separate environments so that a value which does differ later has
 * somewhere to differ.
 *
 * `preview` is the one name left in this product that does not match a build,
 * and it is not one this repository can rename. An EAS environment is a store
 * of values rather than a build: EAS gives every project `development`,
 * `preview` and `production`, and naming a fourth is an Enterprise or
 * Production plan feature this project does not use. It held the values of the
 * staging lane that was retired on 31 August 2026, and it has carried the
 * end-to-end APK's and the internal build's together since `internal` was
 * added on 1 September 2026. eas.json is where each profile names the
 * environment it reads.
 *
 * A build fails outright when its environment is empty, because `app.config.ts`
 * validates the environment before it returns a config. So an environment that
 * is never used still has to be filled.
 */
const DEVELOPMENT_EAS_ENVIRONMENTS = ['development', 'preview'] as const;

/**
 * The one EAS environment that takes the production values.
 *
 * What the `production` build profile reads. Its values come from
 * `.env.production` and from nowhere else, and that separation is kept for what
 * it can catch rather than for what it catches today: both files name the one
 * database, read on 2 September 2026, and they really did differ between 31
 * August and 2 September, when `.env.production` still named a project that had
 * been deleted. Reading them apart costs nothing and is what leaves such a
 * divergence visible rather than papered over. AGENTS.md, under "One database",
 * is where that project is named.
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

/** The exit code a shell reads as failure. */
const FAILURE = 1;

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
 * Refuses the whole run when a file names a Supabase project that is not there.
 *
 * The values these files hold are the ones an installed app talks to, and this
 * command overwrites whatever EAS is holding, so pushing a dead project's
 * address is how a working environment is replaced by one nothing answers on.
 * Neither file is in git, which is what makes this a guard rather than a fix:
 * nothing merged can correct the copy on somebody's machine.
 *
 * Both halves are asked before either is written, so the refusal lands before
 * anything reaches EAS rather than after the development half has gone up. And
 * a value that names no Supabase project is left alone: `projectRefIn` answers
 * null for it, which is this check having nothing to say rather than a reason
 * to stop.
 *
 * @param halves - Each environment file's name against the values read from it.
 * @throws {Error} When a name server says one of the projects does not exist.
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

/**
 * Copies the public half of the repository's environment files up to EAS, into
 * every environment a build profile can name.
 *
 * Neither file is in git, so an EAS worker has no way to read one. This is the
 * sync that closes that gap, and it sends exactly what `src/env-contract.ts`
 * declares: the schema strips everything else, so a secret sitting in the same
 * file cannot travel with them.
 *
 * Two files, one per environment, carrying the same names. They name the one
 * database, read on 2 September 2026. `.env` fills `development` and
 * `preview`; `.env.production` fills `production` alone, and is read on its own
 * so that neither `.env` nor a shell export can reach it. A production value
 * that is missing is skipped rather than filled in from the other file, which
 * is what keeps that reading honest the day the two stop agreeing, as they did
 * between 31 August and 2 September 2026.
 *
 * Run it after any change to those values. `eas env:set` is create-or-update,
 * so running it twice is harmless.
 */
async function main(): Promise<void> {
  // Resolved from this file rather than from the working directory, so it does
  // not matter whether the script was started from the repository root or from
  // `apps/app`.
  const appDir = path.resolve(__dirname, APP_DIR_FROM_SCRIPT);

  const developmentEnv = resolveBuildEnv(appDir, `the repository ${DEVELOPMENT_ENV_FILE}`);
  const productionEnv = resolveProductionEnv(appDir, `the repository ${PRODUCTION_ENV_FILE}`);

  // Both halves are read and the project each of them names is asked about
  // before a single value goes up. A file naming a project that has been
  // deleted is the one failure this command cannot recover from on its own:
  // EAS is holding the working values until the moment this overwrites them.
  await refuseAProjectThatIsNotThere([
    [DEVELOPMENT_ENV_FILE, developmentEnv],
    [PRODUCTION_ENV_FILE, productionEnv],
  ]);

  for (const environment of DEVELOPMENT_EAS_ENVIRONMENTS) {
    fillEnvironment(appDir, environment, developmentEnv, DEVELOPMENT_ENV_FILE);
  }

  // Second, so a production half that is not ready yet cannot stop the
  // development half being pushed.
  fillEnvironment(appDir, PRODUCTION_EAS_ENVIRONMENT, productionEnv, PRODUCTION_ENV_FILE);
}

// `.catch` rather than a top-level `await`: this package declares no module
// type, so `tsx` loads this file as CommonJS, where `__dirname` above is
// defined and a top-level await is a syntax error. A refusal is one line and an
// exit code, which is what every other command in this repository does.
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = FAILURE;
});
