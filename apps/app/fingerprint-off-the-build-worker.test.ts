import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createFingerprintAsync } from 'expo/fingerprint';
import type { Fingerprint, Options } from 'expo/fingerprint';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

import { EAS_COMMIT_ENV_KEY, NAMES_ONLY_A_BUILD_WORKER_SETS } from './src/build-identity';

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

/** The environment name the stand-in is told where to record its own loading under. */
const LOADING_RECORD_ENV_KEY = 'TRELLIS_FINGERPRINT_PROBE_LOADING_RECORD';

/** The environment name Node takes its own flags from, which is how the stand-in is loaded. */
const NODE_OPTIONS_ENV_KEY = 'NODE_OPTIONS';

/**
 * The directory every record of loading this run is written into.
 *
 * Made fresh rather than derived, because a derived path is one a killed run
 * can leave a file at and a later run can read back as its own: the record
 * would say the stand-in loaded when nothing had, which is exactly the silent
 * pass this file exists to remove. `mkdtempSync` creates the directory as it
 * names it, so nothing in it can predate this run. Under the system temporary
 * directory because nothing of this may land in the repository, and removed
 * whole once the suite is done.
 */
const WHERE_LOADING_IS_RECORDED = mkdtempSync(path.join(os.tmpdir(), 'trellis-stand-in-loaded-'));

/**
 * Where a reading tells the stand-in to record that it loaded.
 *
 * @param reading - Which reading's record this is.
 * @returns A path inside this run's own directory, which starts out absent.
 */
function aRecordOfLoadingFor(reading: string): string {
  return path.join(WHERE_LOADING_IS_RECORDED, `${reading}.txt`);
}

/** Where the reading that delivers the stand-in tells it to record that it loaded. */
const A_DELIVERED_STAND_IN_RECORDS_AT = aRecordOfLoadingFor('delivered');

/** Where a reading that withholds the delivery names a record, which nothing then writes. */
const A_WITHHELD_STAND_IN_RECORDS_AT = aRecordOfLoadingFor('withheld');

/** Where the reading taken without this repository's own removal records its loading. */
const A_WHOLE_CONFIG_READING_RECORDS_AT = aRecordOfLoadingFor('whole-config');

/**
 * The program `@expo/fingerprint` evaluates the app config in.
 *
 * `getExpoConfigLoaderPath` in its own `build/ExpoConfig.js` spawns `node` on
 * this file and reads the evaluated config back over an IPC channel, so it is
 * the one child whose reading of the environment is hashed. Every other child
 * of a reading is beside the point: `NODE_OPTIONS` reaches all of them, and an
 * Android reading measured on 2026-09-13 loaded the stand-in three times, so a
 * record that only said a load had happened said nothing about the child that
 * matters.
 *
 * Naming a file inside a dependency couples this reading to `@expo/fingerprint`
 * and that is deliberate: a rename upstream makes this reading go red rather
 * than let it pass over a config child that never got the stand-in, which is
 * the direction a guard should fail in.
 */
const THE_PROGRAM_THE_CONFIG_IS_EVALUATED_IN = 'ExpoConfigLoader.js';

/**
 * What a reading says when the stand-in it asked for never reached the config.
 *
 * One literal, thrown by the reading below and asserted by the test that
 * withholds the delivery, so that test pins this failure rather than any
 * failure at all.
 */
const NOTHING_RECORDED_IT_LOADING =
  'the stand-in never loaded into the program the app config is evaluated in, so this reading was taken without it';

/**
 * Which programs the stand-in recorded loading into, at a path a reading named.
 *
 * One entry per load and in the order they were appended, because a reading
 * loads the stand-in into every node child it spawns and which of them got it
 * is the whole question. No entries at all where no file was written, which is
 * the answer a reading with the delivery withheld is meant to get.
 *
 * @param where - The path that reading named.
 * @returns The program of each recorded load.
 */
function programsTheStandInLoadedInto(where: string): string[] {
  let recorded = '';
  try {
    recorded = readFileSync(where, 'utf8');
  } catch {
    return [];
  }
  return recorded
    .split('\n')
    .filter((line) => line.startsWith(PROBE_MARK))
    .map((line) => line.slice(PROBE_MARK.length));
}

/**
 * Whether the stand-in reached the child the app config is evaluated in.
 *
 * @param where - The path that reading named.
 * @returns True where one of the recorded loads names that program.
 */
function itLoadedIntoTheConfigChild(where: string): boolean {
  return programsTheStandInLoadedInto(where).some((program) =>
    program.endsWith(THE_PROGRAM_THE_CONFIG_IS_EVALUATED_IN),
  );
}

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

/**
 * A source hook that removes nothing, which lifts this repository's own.
 *
 * `readOptionsAsync` in `@expo/fingerprint/build/Options.js` spreads the
 * explicit options over the ones `fingerprint.config.js` supplied, so naming
 * one here is how a reading sees the evaluated app config as the config itself
 * wrote it. Every other reading in this file keeps the repository's own hook,
 * which deletes `extra.buildCommit` before anything is hashed and before
 * `fingerprint.sources` is handed back, so the one value a build worker's
 * environment can put into the config is invisible in all of them.
 */
const NOTHING_IS_REMOVED: NonNullable<Options['fileHookTransform']> = (_source, chunk) => chunk;

/** How a build worker's whole environment is stood in for, where a reading does. */
interface StandingInForABuildWorker {
  /** Where the stand-in is told to record that it loaded. */
  readonly recordingItLoadedAt: string;
  /**
   * Whether to leave out the `--require` that delivers it.
   *
   * This is what gives the record its meaning. With the delivery withheld
   * nothing is written, so a record that is there is delivery having happened
   * rather than an artefact of a reading having been taken at all.
   */
  readonly withholdingTheDelivery?: boolean;
}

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
   * How to answer every name this machine does not set, the way a build
   * worker's environment does. Absent is this machine as it stands.
   */
  readonly asABuildWorker?: StandingInForABuildWorker;
  /**
   * Whether to take this one with this repository's own removal of
   * `extra.buildCommit` lifted, so the hashed sources show what the app config
   * really said rather than what survives the hook.
   */
  readonly seeingWhatTheConfigSaid?: boolean;
}

/**
 * The reading taken with the stand-in delivered, shared by the two tests that
 * compare it with this machine's so the fingerprint is taken once between them.
 */
const AS_A_BUILD_WORKER: Reading = {
  asABuildWorker: { recordingItLoadedAt: A_DELIVERED_STAND_IN_RECORDS_AT },
};

/**
 * The same reading with this repository's own removal lifted.
 *
 * Its own record rather than the one above, so its delivery is witnessed on its
 * own account: a record two readings append to would let one of them be vouched
 * for by the other.
 */
const AS_A_BUILD_WORKER_SEEING_WHAT_THE_CONFIG_SAID: Reading = {
  asABuildWorker: { recordingItLoadedAt: A_WHOLE_CONFIG_READING_RECORDS_AT },
  seeingWhatTheConfigSaid: true,
};

/**
 * Puts one reading's environment in place, through the runner's own stubbing.
 *
 * Stands apart from the reading below because it is the whole of what a reading
 * says about this process before anything is spawned: the public values the app
 * config is evaluated against, the worker-only names this reading either sets or
 * takes away, and the two names the stand-in reads its own mark and its own
 * record from. Delivering the stand-in is the separate act beside it, because
 * that one is withheld on purpose by the reading that proves the record of
 * loading means anything, and this one never is.
 *
 * @param reading - Which environment to put in place.
 */
function stubTheEnvironmentFor(reading: Reading): void {
  const workerEnv = reading.workerEnv ?? {};
  for (const [name, value] of Object.entries(reading.publicEnv ?? PUBLIC_ENV_FOR_THE_RUN)) {
    vi.stubEnv(name, value);
  }
  for (const name of NAMES_ONLY_A_BUILD_WORKER_SETS) {
    vi.stubEnv(name, workerEnv[name]);
  }
  const standingIn = reading.asABuildWorker;
  if (standingIn !== undefined) {
    vi.stubEnv(PROBE_MARK_ENV_KEY, PROBE_MARK);
    vi.stubEnv(LOADING_RECORD_ENV_KEY, standingIn.recordingItLoadedAt);
  }
}

/**
 * Asks Node to load the stand-in into every child the reading spawns.
 *
 * Stands apart because the delivery is the one thing a reading does that no
 * value in the environment can express: a `--require` appended to
 * `NODE_OPTIONS` is the whole of how the stand-in reaches the child the app
 * config is evaluated in. Withholding it is what a reading asks for to prove the
 * record of loading is not a vacuity, so the withholding is read here rather
 * than at the call, beside the append whose absence it is.
 *
 * @param standingIn - How this reading stands in for a build worker.
 */
function deliverTheStandIn(standingIn: StandingInForABuildWorker): void {
  if (standingIn.withholdingTheDelivery === true) {
    return;
  }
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

/**
 * Takes the project fingerprint the way `eas build` takes it for this app.
 *
 * The evaluated config has to be in the sources that come back, because
 * `@expo/fingerprint` answers an empty source list where the config would not
 * evaluate at all: two fingerprints taken without it agree for the wrong reason
 * and no source carries the sentinel, which would pass the assertions below
 * while proving nothing.
 *
 * A reading that asked for the stand-in has to have got it in the child that
 * evaluates the app config, for the same reason and with the same force.
 * `NODE_OPTIONS` reaches that child today and is the whole of how the stand-in
 * arrives, but nothing about the two hashes agreeing says it arrived: a
 * stand-in that never loaded leaves exactly what a correct one leaves. Nor does
 * a bare record of a load, because `NODE_OPTIONS` reaches every child of a
 * reading and an Android reading spawns three, so a config child that missed it
 * would still be vouched for by the two that did not matter. So the reading
 * reads back which programs the stand-in recorded loading into and throws where
 * the one whose environment is hashed is not among them.
 *
 * @param reading - Which environment to take this one in.
 * @returns The fingerprint, sources and all.
 * @throws {Error} When a reading that asked for the stand-in evaluated its
 *   config without it.
 */
async function takeTheFingerprint(reading: Reading): Promise<Fingerprint> {
  const standingIn = reading.asABuildWorker;
  stubTheEnvironmentFor(reading);
  if (standingIn !== undefined) {
    deliverTheStandIn(standingIn);
  }

  const fingerprint = await createFingerprintAsync(
    PROJECT_ROOT,
    reading.seeingWhatTheConfigSaid === true
      ? { ...FINGERPRINT_OPTIONS, fileHookTransform: NOTHING_IS_REMOVED }
      : FINGERPRINT_OPTIONS,
  );

  expect(fingerprint.sources).toContainEqual(
    expect.objectContaining({ type: 'contents', id: EXPO_CONFIG_SOURCE_ID }),
  );
  if (standingIn !== undefined && !itLoadedIntoTheConfigChild(standingIn.recordingItLoadedAt)) {
    throw new Error(
      `${NOTHING_RECORDED_IT_LOADING}: ${standingIn.recordingItLoadedAt} names ${JSON.stringify(programsTheStandInLoadedInto(standingIn.recordingItLoadedAt))}.`,
    );
  }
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
    reading.asABuildWorker ?? null,
    reading.seeingWhatTheConfigSaid === true,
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

/** What the stand-in answers one kind of reader, across the three legs of the proxy. */
interface OneReadersAnswers {
  /** What reading the name gives back, which is the read trap. */
  readonly value: string;
  /** Whether the name is reported present, which is the membership trap beside it. */
  readonly present: boolean;
  /**
   * Whether a copy of the whole environment carries the one name no machine
   * sets, which is the `ownKeys` leg and the only one that can supply a name
   * nobody asked for.
   */
  readonly aWholesaleCopyCarriesTheNameNoMachineSets: boolean;
  /**
   * Whether `Object.hasOwn` says the environment holds the name, which is the
   * descriptor trap.
   *
   * False to both readers for a name this machine lacks, and that is a stated
   * limit rather than a defect: `Object.hasOwn` is a builtin whose own frame
   * names no file, so it reads as a caller from outside this repository however
   * it is written. Recorded so the day that stops being true a test says so
   * rather than the blind spot below quietly going stale.
   */
  readonly heldAsTheEnvironmentsOwn: boolean;
}

/** What the stand-in answers for one name, to each of the two kinds of reader. */
interface TwoAnswers {
  /** What this repository's own code is given, which is where it stands in. */
  readonly toThisRepository: OneReadersAnswers;
  /** What a reader whose frame names no file is given, which is this machine as it stands. */
  readonly toAnybodyElse: OneReadersAnswers;
}

/**
 * What the stand-in answers for one name, asked of it as a program.
 *
 * `a-build-workers-environment.js` run rather than preloaded is its own
 * witness: it installs itself and then asks about the name it is given twice,
 * once as itself and once through a reader whose frame names no file, so both
 * answers come back through the same decision every read in a reading goes
 * through. Its own foot is where the three legs are asked.
 *
 * It is asked with no record named, so this witness writes nothing anywhere:
 * recording is something a reading asks for by name, and asking for none is how
 * that is proved to be true.
 *
 * @param name - The environment name to ask about.
 * @returns What each kind of reader was given.
 */
function whatTheStandInAnswersFor(name: string): TwoAnswers {
  const asked = spawnSync(process.execPath, [A_BUILD_WORKERS_ENVIRONMENT, name], {
    env: {
      ...process.env,
      [PROBE_MARK_ENV_KEY]: PROBE_MARK,
      [LOADING_RECORD_ENV_KEY]: undefined,
    },
    encoding: 'utf8',
  });

  expect(asked.status).toBe(0);
  return JSON.parse(asked.stdout) as TwoAnswers;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(() => {
  rmSync(WHERE_LOADING_IS_RECORDED, { recursive: true, force: true });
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
 * weeks. The tests below are what that costs now.
 *
 * The two in the middle take the fingerprint twice, once as this machine sees
 * the world and once with `a-build-workers-environment.js` answering every name
 * this machine does not set. That stand-in is the whole of the arrangement and
 * it enumerates nothing: a build worker is this machine's environment plus names
 * nobody here can list, so the way to stand in for it is to answer them all. A
 * name that moves the hash then shows up without having been declared, and the
 * mark it carries says which name it was.
 *
 * A stand-in that quietly answered nothing would leave both readings agreeing
 * over nothing at all, so three things are witnessed before either hash is
 * believed. The first test asks the stand-in what it answers, on all four legs
 * of the proxy and to both kinds of reader, because a leg nothing asks about is
 * a leg that can stop guarding in silence. And every reading that asks for the
 * stand-in reads back the record it wrote of its own loading, because
 * `NODE_OPTIONS` reaching the child the app config is evaluated in is delivery
 * this suite would otherwise be arguing rather than witnessing: agreeing hashes
 * and no reported name is what a stand-in that never arrived leaves behind too.
 * The record names the program each load happened in, and the reading looks for
 * that one child rather than for a load at all, because `NODE_OPTIONS` reaches
 * every child of a reading and an Android reading spawns three, so a bare count
 * of loads would be vouched for by two children whose environment is never
 * hashed. The last test is what stops the record being a vacuity of its own, by
 * withholding the one flag that delivers it and showing the reading goes red.
 *
 * Neither of those says the stand-in answered the app config's own reads, and
 * that composition is the whole guarantee: the traps could be right, the
 * delivery could land, and every read inside the config child could still fall
 * to the reader that is not this repository, for instance the day the config
 * stops being compiled under its real path. Both hashes would agree and no name
 * would be reported, which is what a correct reading looks like. So one reading
 * is taken with this repository's own removal of `extra.buildCommit` lifted,
 * and it names `EAS_BUILD_GIT_COMMIT_HASH` in the hashed sources. That is the
 * stand-in answering `resolveBuildCommit` inside the config child, end to end,
 * and it is what makes the empty list beside it a statement about the removal
 * rather than about silence.
 *
 * The opposite fault, a stand-in that answers everywhere, is already loud and
 * needs no witness: `@expo/env` reads `EXPO_NO_DOTENV` through `getenv.boolish`,
 * which throws on a value that is not a boolean, so the config stops evaluating
 * and the reading says so. Measured both ways on 2026-09-13.
 *
 * Four things this still cannot see, written down because a guard whose blind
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
 * 4. A read this repository makes through a builtin, because a builtin's own
 *    frame names no file and so reads as somebody else however it is written.
 *    `{ ...process.env }` is inline bytecode and is stood in for;
 *    `Object.keys(process.env)`, `Object.hasOwn(process.env, name)` and
 *    `hasOwnProperty` beside it are not. Nothing on the config's own path does
 *    any of the three today, and the witness records the `Object.hasOwn` answer
 *    so the day one of them starts being stood in for a test says so rather
 *    than this entry going stale.
 */
describe('the fingerprint, taken against the whole environment a build worker has', () => {
  it('stands in for what this machine lacks, where this repository is reading', () => {
    expect(whatTheStandInAnswersFor(A_NAME_NO_MACHINE_SETS)).toEqual({
      toThisRepository: {
        value: `${PROBE_MARK}${A_NAME_NO_MACHINE_SETS}`,
        present: true,
        aWholesaleCopyCarriesTheNameNoMachineSets: true,
        heldAsTheEnvironmentsOwn: false,
      },
      toAnybodyElse: {
        value: '',
        present: false,
        aWholesaleCopyCarriesTheNameNoMachineSets: false,
        heldAsTheEnvironmentsOwn: false,
      },
    });
  });

  it('leaves a name this machine really sets exactly as this machine has it', () => {
    const aNameThisMachineSets = whatTheStandInAnswersFor(PROBE_MARK_ENV_KEY);

    expect(aNameThisMachineSets.toThisRepository.value).toBe(PROBE_MARK);
    expect(aNameThisMachineSets.toAnybodyElse.value).toBe(PROBE_MARK);
    expect(aNameThisMachineSets.toThisRepository.heldAsTheEnvironmentsOwn).toBe(true);
    expect(aNameThisMachineSets.toAnybodyElse.heldAsTheEnvironmentsOwn).toBe(true);
  });

  it('is the same one this machine takes, whatever else that worker sets', async () => {
    const onThisMachine = await fingerprintFor({});
    const onABuildWorker = await fingerprintFor(AS_A_BUILD_WORKER);

    expect(onABuildWorker.hash).toBe(onThisMachine.hash);
  });

  it('carries no value only that worker could have supplied', async () => {
    const onABuildWorker = await fingerprintFor(AS_A_BUILD_WORKER);

    expect(namesThatReachedTheHash(onABuildWorker)).toEqual([]);
  });

  it('answered the app config itself, which is what the empty list above means', async () => {
    const asTheConfigWroteIt = await fingerprintFor(AS_A_BUILD_WORKER_SEEING_WHAT_THE_CONFIG_SAID);

    expect(namesThatReachedTheHash(asTheConfigWroteIt)).toEqual([EAS_COMMIT_ENV_KEY]);
  });

  it('goes red where the flag that delivers the stand-in is withheld', async () => {
    await expect(
      takeTheFingerprint({
        asABuildWorker: {
          recordingItLoadedAt: A_WITHHELD_STAND_IN_RECORDS_AT,
          withholdingTheDelivery: true,
        },
      }),
    ).rejects.toThrow(NOTHING_RECORDED_IT_LOADING);
    expect(programsTheStandInLoadedInto(A_WITHHELD_STAND_IN_RECORDS_AT)).toEqual([]);
  });
});
