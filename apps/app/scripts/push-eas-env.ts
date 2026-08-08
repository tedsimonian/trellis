import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { resolveBuildEnv } from '../build-env';
import { PUBLIC_ENV_KEYS } from '../src/env-contract';

/**
 * The EAS environment the `development` build profile reads, per eas.json.
 *
 * One environment for now. `preview` and `production` join it when there is
 * something to promote to, and they take the same values.
 */
const EAS_ENVIRONMENT = 'development';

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
 * Copies the public half of the repository's `.env` up to EAS.
 *
 * The repository keeps one `.env` and it is not in git, so an EAS worker has no
 * way to read it. This is the sync that closes that gap, and it sends exactly
 * what `src/env-contract.ts` declares: the schema strips everything else, so a
 * secret sitting in the same file cannot travel with them.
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
        EAS_ENVIRONMENT,
        '--name',
        key,
        '--value',
        value,
      ],
      { cwd: appDir, stdio: 'inherit' },
    );
  }
}

main();
