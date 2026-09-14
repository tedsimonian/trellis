import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { GENERATED_NATIVE_PROJECT_DIRS, easRefusal } from './generated-native-projects';

/**
 * Every EAS command this repository runs from a terminal, with one guard in
 * front of it.
 *
 * `eas` has to run in `apps/app`, because that is where `eas.json` and the Expo
 * config are. `pnpm eas` is the one way in, so that the guard cannot be walked
 * around, and a development build is
 * `pnpm eas build --profile development --platform android`.
 *
 * The guard itself is `easRefusal`, and `generated-native-projects.ts` carries
 * the reasoning behind it.
 */

/** Where `apps/app` sits, relative to this file's directory. */
const APP_DIR_FROM_SCRIPT = '..';

/** What a process that was killed by a signal reports as its exit code. */
const KILLED_BY_SIGNAL_EXIT_CODE = 1;

/** Which of {@link GENERATED_NATIVE_PROJECT_DIRS} are on disk right now. */
function nativeProjectsPresent(appDir: string): string[] {
  return GENERATED_NATIVE_PROJECT_DIRS.filter((dir) => existsSync(path.join(appDir, dir)));
}

/**
 * Runs `eas` in the app directory and answers with the code to exit on.
 *
 * `eas` is resolved off the PATH rather than out of `node_modules`, because it
 * is installed globally here and never as a dependency. That is the same way
 * `push-eas-env.ts` reaches it.
 */
function runEas(appDir: string, easArgs: readonly string[]): number {
  const result = spawnSync('eas', [...easArgs], { cwd: appDir, stdio: 'inherit' });
  if (result.error !== undefined) {
    console.error(`Could not run \`eas\`: ${result.error.message}`);
    return KILLED_BY_SIGNAL_EXIT_CODE;
  }
  return result.status ?? KILLED_BY_SIGNAL_EXIT_CODE;
}

/**
 * The wrapper: refuse, or hand the arguments on unchanged.
 */
function main(): void {
  // Resolved from this file rather than from the working directory, so it does
  // not matter where the command was started from.
  const appDir = path.resolve(__dirname, APP_DIR_FROM_SCRIPT);
  const easArgs = process.argv.slice(2);

  const refusal = easRefusal(easArgs, nativeProjectsPresent(appDir));
  if (refusal !== null) {
    console.error(refusal);
    process.exit(1);
  }

  process.exit(runEas(appDir, easArgs));
}

main();
