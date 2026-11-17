import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { GENERATED_NATIVE_PROJECT_DIRS, easRefusal } from './generated-native-projects';

const APP_DIR_FROM_SCRIPT = '..';

const KILLED_BY_SIGNAL_EXIT_CODE = 1;

function nativeProjectsPresent(appDir: string): string[] {
  return GENERATED_NATIVE_PROJECT_DIRS.filter((dir) => existsSync(path.join(appDir, dir)));
}

function runEas(appDir: string, easArgs: readonly string[]): number {
  const result = spawnSync('eas', [...easArgs], { cwd: appDir, stdio: 'inherit' });
  if (result.error !== undefined) {
    console.error(`Could not run \`eas\`: ${result.error.message}`);
    return KILLED_BY_SIGNAL_EXIT_CODE;
  }
  return result.status ?? KILLED_BY_SIGNAL_EXIT_CODE;
}

function main(): void {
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
