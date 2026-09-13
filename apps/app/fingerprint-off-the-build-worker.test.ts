import { spawnSync } from 'node:child_process';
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
 * So a value only the worker can know may not reach the hash. This file holds
 * that in two ways, and they are not the same guarantee. The named half asserts
 * it for every name declared on `NAMES_ONLY_A_BUILD_WORKER_SETS`, which is the
 * legible statement about the name that really did stop two builds. The general
 * half asserts it for every name at all, declared or not, by standing a build
 * worker's whole environment in place of this machine's; that is what an
 * undeclared name falls through, and its own docblock is below.
 *
 * Both assert over the real fingerprint rather than over a copy of the rule: the
 * app config is evaluated through `@expo/fingerprint` itself and the readings
 * are compared.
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
 * being malformed, and unique so the hashed app config can be searched for it.
 */
const SENTINEL = '00000000000000000000000000000000decafbad';

/**
 * The file `node --require` loads to put a build worker's environment in place.
 *
 * Its own header is the whole mechanism. Named from this file's directory rather
 * than by a relative specifier, because what is wanted is an absolute path to
 * hand `NODE_OPTIONS` rather than a module this suite imports: importing it
 * would replace this process's own environment.
 */
const A_BUILD_WORKERS_ENVIRONMENT = path.join(PROJECT_ROOT, 'a-build-workers-environment.js');

/**
 * The mark every value that stand-in supplies opens with.
 *
 * Declared here and handed over in `TRELLIS_FINGERPRINT_PROBE_MARK`, so there is
 * one literal: a second copy in the stand-in could drift from this one and turn
 * the search below into a search for a string nothing was ever going to hold.
 * Spelt as a sentence so a failure names the fault rather than a code.
 */
const PROBE_MARK = 'a-build-worker-set-';

/** The environment name the mark travels to the stand-in under. */
const PROBE_MARK_ENV_KEY = 'TRELLIS_FINGERPRINT_PROBE_MARK';

/** The environment name Node takes its own flags from, which is how the stand-in is loaded. */
const NODE_OPTIONS_ENV_KEY = 'NODE_OPTIONS';

/**
 * A name nothing anywhere sets, asked of the stand-in to prove it stands in.
 *
 * Spelt as what it is rather than borrowed from EAS, because a real name could
 * one day be set on the machine taking the reading and the answer would change
 * for a reason that has nothing to do with what is being asked.
 */
const A_NAME_NO_MACHINE_SETS = 'A_NAME_NO_MACHINE_SETS';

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

/** How a reading is described, which is both what it sets and what it caches under. */
interface Reading {
  /**
   * Worker-only names to set for this run. Any name left out is removed from the
   * environment, which is the developer machine's case.
   */
  readonly workerEnv?: Readonly<Record<string, string>>;
  /** The public values the app config is evaluated against. */
  readonly publicEnv?: Readonly<Record<string, string>>;
  /**
   * Whether to answer every name this machine does not set, the way a build
   * worker's environment does.
   */
  readonly asABuildWorker?: boolean;
}

/**
 * Takes the project fingerprint the way `eas build` takes it for this app.
 *
 * The evaluated config has to be in the sources that come back, because
 * `@expo/fingerprint` answers an empty source list where the config would not
 * evaluate at all: two fingerprints taken without it agree for the wrong reason
 * and no source carries the sentinel, which would pass the assertions below
 * while proving nothing.
 *
 * @param reading - Which environment to take this one in.
 * @returns The fingerprint, sources and all.
 */
async function takeTheFingerprint(reading: Reading): Promise<Fingerprint> {
  const workerEnv = reading.workerEnv ?? {};
  for (const [name, value] of Object.entries(reading.publicEnv ?? PUBLIC_ENV_FOR_THE_RUN)) {
    vi.stubEnv(name, value);
  }
  for (const name of NAMES_ONLY_A_BUILD_WORKER_SETS) {
    vi.stubEnv(name, workerEnv[name]);
  }
  if (reading.asABuildWorker === true) {
    vi.stubEnv(PROBE_MARK_ENV_KEY, PROBE_MARK);
    // Appended rather than set, because the runner has its own flags here and
    // this reading may not take them away. Bound to a record first for the
    // reason `resolveBuildCommit` binds one: a dynamic read of `process.env` is
    // typed `any` in this program.
    const environment: Record<string, string | undefined> = process.env;
    const alreadyAsked = environment[NODE_OPTIONS_ENV_KEY] ?? '';
    vi.stubEnv(
      NODE_OPTIONS_ENV_KEY,
      `${alreadyAsked} --require "${A_BUILD_WORKERS_ENVIRONMENT}"`.trim(),
    );
  }

  const fingerprint = await createFingerprintAsync(PROJECT_ROOT, FINGERPRINT_OPTIONS);

  expect(fingerprint.sources).toContainEqual(
    expect.objectContaining({ type: 'contents', id: EXPO_CONFIG_SOURCE_ID }),
  );
  return fingerprint;
}

/**
 * One reading per environment shape, keyed on the shape itself.
 *
 * Each reading walks the whole project and spawns a child process to evaluate
 * `app.config.ts`, so the shapes the tests share are taken once between them.
 */
const readingsTaken = new Map<string, Promise<Fingerprint>>();

/**
 * The fingerprint for one environment shape, taken the first time it is asked
 * for and handed back unchanged afterwards.
 *
 * @param reading - Which environment to take it in.
 * @returns The fingerprint, sources and all.
 */
function fingerprintFor(reading: Reading): Promise<Fingerprint> {
  const shape = JSON.stringify([
    reading.workerEnv ?? {},
    reading.publicEnv ?? PUBLIC_ENV_FOR_THE_RUN,
    reading.asABuildWorker === true,
  ]);
  const alreadyTaken = readingsTaken.get(shape);
  if (alreadyTaken !== undefined) {
    return alreadyTaken;
  }

  const beingTaken = takeTheFingerprint(reading);
  readingsTaken.set(shape, beingTaken);
  return beingTaken;
}

/**
 * Every name the stand-in supplied a value for that reached the hashed sources.
 *
 * Read back off the mark rather than off a list of names, so a failure says
 * which name leaked without anything having declared it first.
 *
 * @param fingerprint - A reading taken with the stand-in in place.
 * @returns The names, in order and without repeats.
 */
function namesThatReachedTheHash(fingerprint: Fingerprint): string[] {
  const carried = JSON.stringify(fingerprint.sources).matchAll(
    new RegExp(`${PROBE_MARK}([A-Za-z0-9_]+)`, 'g'),
  );
  return [...new Set([...carried].map((match) => match[1] ?? ''))].sort();
}

/** What the stand-in answers for one name, to each of the two kinds of reader. */
interface TwoAnswers {
  /** What this repository's own code is given, which is where it stands in. */
  readonly toThisRepository: string;
  /** What a reader whose frame names no file is given, which is the real value. */
  readonly toAnybodyElse: string;
}

/**
 * What the stand-in answers for one name, asked of it as a program.
 *
 * `a-build-workers-environment.js` run rather than preloaded is its own
 * witness: it installs itself and then reads the name it is given twice, once as
 * itself and once through a reader whose frame names no file, so both answers
 * come back through the same decision every read in a reading goes through.
 *
 * @param name - The environment name to ask about.
 * @returns What each kind of reader was given.
 */
function whatTheStandInAnswersFor(name: string): TwoAnswers {
  const asked = spawnSync(process.execPath, [A_BUILD_WORKERS_ENVIRONMENT, name], {
    env: { ...process.env, [PROBE_MARK_ENV_KEY]: PROBE_MARK },
    encoding: 'utf8',
  });

  expect(asked.status).toBe(0);
  const [toThisRepository = '', toAnybodyElse = ''] = asked.stdout.split('\n');
  return { toThisRepository, toAnybodyElse };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the fingerprint the runtime version is taken from', () => {
  it.each(NAMES_ONLY_A_BUILD_WORKER_SETS)(
    'is the same whether or not %s is set, which only a build worker sets',
    async (name) => {
      const offTheWorker = await fingerprintFor({});
      const onTheWorker = await fingerprintFor({ workerEnv: { [name]: SENTINEL } });

      expect(onTheWorker.hash).toBe(offTheWorker.hash);
    },
  );

  it.each(NAMES_ONLY_A_BUILD_WORKER_SETS)(
    'the hashed app config carries nothing holding %s',
    async (name) => {
      const onTheWorker = await fingerprintFor({ workerEnv: { [name]: SENTINEL } });

      expect(JSON.stringify(onTheWorker.sources)).not.toContain(SENTINEL);
    },
  );

  it('still hashes the rest of extra, so only the commit was taken out', async () => {
    const asRecorded = await fingerprintFor({});
    const withAnotherAddress = await fingerprintFor({
      publicEnv: {
        ...PUBLIC_ENV_FOR_THE_RUN,
        EXPO_PUBLIC_SUPABASE_URL: 'https://somewhere-else.supabase.co',
      },
    });

    expect(withAnotherAddress.hash).not.toBe(asRecorded.hash);
  });
});

/**
 * The same line, held for a name nobody has declared.
 *
 * Everything above is parameterised on `NAMES_ONLY_A_BUILD_WORKER_SETS`, so it
 * holds for exactly the names somebody has already thought of. The next one is
 * invisible to it: put `EAS_BUILD_ID` into `extra` beside the commit and both
 * readings above are taken with that name at its ambient value, so the hashes
 * agree, the suite stays green, and the build fails the way it failed for three
 * weeks. These three tests are what that costs now.
 *
 * Two of them take the fingerprint twice, once as this machine sees the world
 * and once with `a-build-workers-environment.js` answering every name this
 * machine does not set. That stand-in is the whole of the arrangement and it
 * enumerates nothing: a build worker is this machine's environment plus names
 * nobody here can list, so the way to stand in for it is to answer them all. A
 * name that moves the hash then shows up without having been declared, and the
 * mark it carries says which name it was.
 *
 * A stand-in that quietly answered nothing would leave both readings agreeing
 * over nothing at all, so the first test asks it what it answers before either
 * of the other two believes what it found. The opposite fault, a stand-in that
 * answers everywhere, is already loud and needs no witness: `@expo/env` reads
 * `EXPO_NO_DOTENV` through `getenv.boolish`, which throws on a value that is
 * not a boolean, so the config stops evaluating and the reading says so.
 * Measured both ways on 2026-09-13.
 *
 * Three things this still cannot see, written down because a guard whose blind
 * spot is stated is worth more than one that reads as total:
 *
 * 1. A name **both** machines set, to different values. The stand-in supplies
 *    only what the machine taking the reading lacks, so `CI`, `NODE_ENV`, `HOME`
 *    and the rest stand as they are. On a laptop `CI` is absent and is covered;
 *    on a forge runner it is set and is not.
 * 2. A value the worker knows that never came through the environment at all:
 *    the path the source is unpacked to, the git state, a file the worker
 *    writes. `process.cwd()` in the app config would be one of those and nothing
 *    here would say so.
 * 3. A name read on this repository's behalf by somebody else's code. The frame
 *    that made the read is what the stand-in answers on, so an Expo config
 *    plugin that put `EAS_BUILD_PROFILE` into the config, or a helper in
 *    `node_modules` asked by name for a value, is outside it. That scoping is
 *    not a preference: answering everything everywhere stops the config
 *    evaluating, and the stand-in's own header holds the two measurements that
 *    say so.
 */
describe('the fingerprint, taken against the whole environment a build worker has', () => {
  it('stands in for what this machine lacks, where this repository is reading', () => {
    expect(whatTheStandInAnswersFor(A_NAME_NO_MACHINE_SETS)).toEqual({
      toThisRepository: `${PROBE_MARK}${A_NAME_NO_MACHINE_SETS}`,
      toAnybodyElse: '',
    });
    expect(whatTheStandInAnswersFor(PROBE_MARK_ENV_KEY).toThisRepository).toBe(PROBE_MARK);
  });

  it('is the same one this machine takes, whatever else that worker sets', async () => {
    const onThisMachine = await fingerprintFor({});
    const onABuildWorker = await fingerprintFor({ asABuildWorker: true });

    expect(onABuildWorker.hash).toBe(onThisMachine.hash);
  });

  it('carries no value only that worker could have supplied', async () => {
    const onABuildWorker = await fingerprintFor({ asABuildWorker: true });

    expect(namesThatReachedTheHash(onABuildWorker)).toEqual([]);
  });
});
