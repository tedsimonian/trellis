import path from 'node:path';

import { createFingerprintAsync } from 'expo/fingerprint';
import type { Fingerprint, Options } from 'expo/fingerprint';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NAMES_ONLY_A_BUILD_WORKER_SETS } from './src/build-identity';

/**
 * The gate on the one thing that can make a build refuse itself.
 *
 * `app.config.ts` asks for `runtimeVersion.policy: 'fingerprint'`, so the
 * runtime version is a hash taken over the evaluated app config and the native
 * inputs beside it. Two machines take that hash: the one that starts the build,
 * and the EAS worker that runs it. EAS compares them at `CONFIGURE_EXPO_UPDATES`
 * and errors the whole build where they differ.
 *
 * So a value only the worker can know may not reach the hash. That is what this
 * test asserts for every name declared on `NAMES_ONLY_A_BUILD_WORKER_SETS`, and
 * it asserts it over the real fingerprint rather than over a copy of the rule:
 * the app config is evaluated twice through `@expo/fingerprint` itself, once
 * with every one of those names absent and once with each of them carrying a
 * value, and the two have to agree.
 *
 * It also holds the narrowing that came with it: `fingerprint.config.js` removes
 * one field rather than the whole `extra` block, so everything else in `extra`
 * is still hashed.
 *
 * `docs/eas-fingerprint-and-the-build-commit-2026-09-13.md` is the measurement
 * behind it, including the two builds this caught.
 */

/** Where the Expo project sits, which is this file's own directory. */
const PROJECT_ROOT = import.meta.dirname;

/**
 * `@expo/fingerprint`'s own id for the hashed copy of the evaluated app config.
 *
 * The source the hook in `fingerprint.config.js` rewrites, and the source whose
 * absence would make every assertion below vacuous, because a config that will
 * not evaluate is dropped from the fingerprint rather than failing the run.
 */
const EXPO_CONFIG_SOURCE_ID = 'expoConfig';

/**
 * A value no other source could hold, stood in for a real commit.
 *
 * Shaped like the hash EAS supplies so nothing in the config can reject it for
 * being malformed, and unique so a search across every hashed source can say
 * whether it travelled.
 */
const SENTINEL = '00000000000000000000000000000000decafbad';

/**
 * The public values `app.config.ts` refuses to return a config without.
 *
 * Supplied by the test so the run does not depend on a `.env` at the repository
 * root, which is absent on CI and is not in git. The values only have to satisfy
 * the contract in `src/env-contract.ts`; nothing here reads them back.
 */
const PUBLIC_ENV_FOR_THE_RUN = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_notarealkey',
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '1-web.apps.googleusercontent.com',
} as const;

/**
 * The arguments eas-cli gives `@expo/fingerprint` for a managed project.
 *
 * From `createFingerprintWithoutLoggingAsync` in
 * `eas-cli/build/fingerprint/cli.js`, so this reads what a build reads.
 */
const FINGERPRINT_OPTIONS: Options = {
  platforms: ['android'],
  ignorePaths: [path.posix.join('android', '**', '*'), path.posix.join('ios', '**', '*')],
  silent: true,
};

/**
 * Takes the project fingerprint the way `eas build` takes it for this app.
 *
 * The evaluated config has to be in the sources that come back, because
 * `@expo/fingerprint` answers an empty source list where the config would not
 * evaluate at all: two fingerprints taken without it agree for the wrong reason
 * and no source carries the sentinel, which would pass the assertions below
 * while proving nothing.
 *
 * @param workerEnv - Worker-only names to set for this run. Any name left out is
 *   removed from the environment, which is the developer machine's case.
 * @param publicEnv - The public values the app config is evaluated against.
 * @returns The fingerprint, sources and all.
 */
async function takeTheFingerprint(
  workerEnv: Readonly<Record<string, string>>,
  publicEnv: Readonly<Record<string, string>> = PUBLIC_ENV_FOR_THE_RUN,
): Promise<Fingerprint> {
  for (const [name, value] of Object.entries(publicEnv)) {
    vi.stubEnv(name, value);
  }
  for (const name of NAMES_ONLY_A_BUILD_WORKER_SETS) {
    vi.stubEnv(name, workerEnv[name]);
  }

  const fingerprint = await createFingerprintAsync(PROJECT_ROOT, FINGERPRINT_OPTIONS);

  expect(fingerprint.sources).toContainEqual(
    expect.objectContaining({ type: 'contents', id: EXPO_CONFIG_SOURCE_ID }),
  );
  return fingerprint;
}

/**
 * One reading per environment shape, keyed on the worker-only names set for it.
 *
 * Each reading walks the whole project and spawns a child process to evaluate
 * `app.config.ts`, so the shapes the tests share are taken once between them.
 */
const readingsTaken = new Map<string, Promise<Fingerprint>>();

/**
 * The fingerprint for one environment shape, taken the first time it is asked
 * for and handed back unchanged afterwards.
 *
 * @param workerEnv - Worker-only names to set for this run.
 * @returns The fingerprint, sources and all.
 */
function fingerprintWith(workerEnv: Readonly<Record<string, string>>): Promise<Fingerprint> {
  const shape = JSON.stringify(workerEnv);
  const alreadyTaken = readingsTaken.get(shape);
  if (alreadyTaken !== undefined) {
    return alreadyTaken;
  }

  const beingTaken = takeTheFingerprint(workerEnv);
  readingsTaken.set(shape, beingTaken);
  return beingTaken;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the fingerprint the runtime version is taken from', () => {
  it.each(NAMES_ONLY_A_BUILD_WORKER_SETS)(
    'is the same whether or not %s is set, which only a build worker sets',
    async (name) => {
      const offTheWorker = await fingerprintWith({});
      const onTheWorker = await fingerprintWith({ [name]: SENTINEL });

      expect(onTheWorker.hash).toBe(offTheWorker.hash);
    },
  );

  it.each(NAMES_ONLY_A_BUILD_WORKER_SETS)(
    'hashes nothing that carries %s, so the two machines cannot disagree',
    async (name) => {
      const onTheWorker = await fingerprintWith({ [name]: SENTINEL });

      expect(JSON.stringify(onTheWorker.sources)).not.toContain(SENTINEL);
    },
  );

  it('still hashes the rest of extra, so only the commit was taken out', async () => {
    const asRecorded = await fingerprintWith({});
    const withAnotherAddress = await takeTheFingerprint(
      {},
      { ...PUBLIC_ENV_FOR_THE_RUN, EXPO_PUBLIC_SUPABASE_URL: 'https://somewhere-else.supabase.co' },
    );

    expect(withAnotherAddress.hash).not.toBe(asRecorded.hash);
  });
});
