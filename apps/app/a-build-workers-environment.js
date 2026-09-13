// A build worker's environment, stood in for on this machine, with no name
// enumerated.
//
// `app.config.ts` asks for `runtimeVersion.policy: 'fingerprint'`, so the
// runtime version is a hash over the evaluated app config and the native inputs
// beside it. Two machines take that hash: whichever one starts a build, and the
// EAS worker that runs it. EAS compares them at `CONFIGURE_EXPO_UPDATES` and
// errors the whole build where they differ. So a value only the worker knows
// may not reach the hash, and `docs/eas-fingerprint-and-the-build-commit-2026-09-13.md`
// is the three weeks that cost.
//
// The guard that came out of it held a list, `NAMES_ONLY_A_BUILD_WORKER_SETS`,
// so it held the line for exactly the names somebody had already thought of.
// The next undeclared name was invisible to it: both readings would be taken
// with that name at its ambient value, the two hashes would agree, and the real
// build would still fail. This file is what closes that, and the way it closes
// it is to stop naming names.
//
// It is loaded with `node --require` into the process that evaluates the app
// config, which `@expo/fingerprint` spawns for itself, so the flag travels in
// `NODE_OPTIONS` and reaches every child of the reading. Once loaded it puts a
// `process.env` in place that answers **every** name this machine does not set,
// and reports every one of them present, which is what a build worker looks
// like from here: the same environment, plus names nobody on this side can
// enumerate. Take the fingerprint with this in place and take it without, and a
// name that moves the hash shows up without having been declared first.
//
// The name of every value it supplies opens with the mark the reading hands it
// in `TRELLIS_FINGERPRINT_PROBE_MARK`, so the test owns that literal and this
// file cannot drift from it. A run that is given no mark refuses to load, which
// drops the evaluated config out of the fingerprint, which is the one thing
// `fingerprint-off-the-build-worker.test.ts` already asserts against.
//
// **Delivery is witnessed rather than argued.** A reading that names a file in
// `TRELLIS_FINGERPRINT_PROBE_LOADING_RECORD` gets one line appended to it every
// time this file loads, naming the program it loaded into, so the reading can
// say this arrived in the child that evaluates the app config rather than
// assume it did. Both halves of that matter: without a record at all the whole
// arrangement has a silent pass, because with everything correct the stand-in
// moves no hash and reports no name, which is exactly what a stand-in that
// never loaded leaves behind; and without the program a record proves only that
// some child of the reading got it, because `NODE_OPTIONS` reaches every child
// and an Android reading spawns three. A run that names no file writes nothing
// anywhere, which is what keeps this a preload that answers names rather than
// one carrying a side effect of its own.
//
// **Only where this repository's own code is the reader.** Answering everything
// everywhere breaks the reading rather than testing it, and both halves of that
// were measured on 2026-09-13: `@expo/config-plugins` reads `EXPO_DEBUG`
// through `getenv.boolish`, which throws on anything that is not a boolean, and
// Node reads `WATCH_REPORT_DEPENDENCIES` on behalf of whatever is requiring a
// module, which turns the loader's IPC channel into a flood of dependency
// reports and leaves the parent with no config at all. Both are names read by
// somebody else's code on its own account, and neither is what a build refuses
// itself over. So the frame that made the read is what decides, and it has to
// be a file of this repository outside `node_modules`.
//
// Nothing imports this file and nothing is meant to. Node loads it, once as a
// `--require` preload and once as a program, so `.fallowrc.json` names it an
// entry point the way it already names the two configuration files beside it.
//
// What this cannot see is written down in `fingerprint-off-the-build-worker.test.ts`,
// above the tests that read it.

/**
 * The mark every supplied value opens with, handed over by the reading.
 *
 * Read rather than written here, because the test searches the hashed sources
 * for it and two copies of one literal is a way for a search to come back empty
 * for the wrong reason.
 */
const MARK = process.env.TRELLIS_FINGERPRINT_PROBE_MARK;

if (!MARK) {
  throw new Error(
    'TRELLIS_FINGERPRINT_PROBE_MARK is unset, so there is no way to tell a stood-in value from a real one.',
  );
}

/**
 * Where a run that asked for one is told to record that this file loaded.
 *
 * Read before anything stands in for it, like the mark above. Absent for every
 * run that did not ask, and absent is the whole of the answer: nothing is
 * written and no module is loaded to write it.
 */
const A_RECORD_OF_LOADING = process.env.TRELLIS_FINGERPRINT_PROBE_LOADING_RECORD;

/** Which argument names the program Node was given, being Node and then the program. */
const ARGUMENT_WITH_THE_PROGRAM = 1;

/**
 * What one load appends to that record.
 *
 * The mark the reading owns, then the program this load happened in, then a
 * newline. One line per load and nothing overwritten, because a reading loads
 * this file into every node child it spawns and not only into the one that
 * evaluates the app config: on 2026-09-13 an ordinary Android reading loaded it
 * three times. Which of those children got it is the whole of what a reading
 * has to decide on, so the program is recorded rather than the bare fact of a
 * load.
 *
 * Empty for a run Node was given no program, which no reading makes.
 */
const WHAT_ONE_LOAD_RECORDS = MARK + (process.argv[ARGUMENT_WITH_THE_PROGRAM] ?? '') + '\n';

/**
 * One name reported as present that this machine does not have.
 *
 * A read trap can only answer a name somebody asks for, so a config that copied
 * the environment wholesale rather than naming a field would pass one. This is
 * the answer to that: the environment reports a name no machine sets, so a
 * wholesale copy carries it into the hashed config. `readPublicEnv` strips it
 * today, which is why this reading stays green, and the day that strip goes it
 * is what goes red.
 */
const A_NAME_THIS_MACHINE_DOES_NOT_SET = 'A_NAME_THIS_MACHINE_DOES_NOT_SET';

/** Where the repository sits, which is two directories above this app. */
const REPOSITORY_ROOT = __dirname.split('/').slice(0, -2).join('/');

/**
 * How many stack frames are taken to find the one that made the read.
 *
 * `Error.captureStackTrace` is given the function below to cut above, so the
 * first frame is the trap that called it and the second is whatever triggered
 * the trap. Nothing deeper is wanted, because a read made on this repository's
 * behalf by somebody else's code is deliberately not this repository's own
 * read, and nothing deeper is affordable either: this runs on every read of a
 * name this machine lacks, and a whole stack is a hundred frames inside a
 * module load.
 */
const FRAMES_TAKEN = 2;

/** Which of those frames made the read, the first being the trap's own. */
const THE_FRAME_THAT_READ = 1;

/** What a file URL opens with, which an ES module's frame names its file by. */
const FILE_URL_PREFIX = 'file://';

/**
 * One plain path for a frame's file, whether it named a path or a file URL.
 *
 * An ES module's frame names its file as a URL and a CommonJS one names it as a
 * path, and both reach here.
 *
 * @param named - What the frame called its file.
 * @returns The same file as a path.
 */
function asAPath(named) {
  return named.startsWith(FILE_URL_PREFIX) ? named.slice(FILE_URL_PREFIX.length) : named;
}

/**
 * Whether a file is one of this repository's own rather than a dependency's.
 *
 * POSIX paths, which is what every machine that takes a reading here runs. The
 * witness at the foot of this file is what fails loudly rather than quietly
 * wherever that stops being true.
 *
 * @param where - The file, as a path.
 * @returns True for a file of this repository outside `node_modules`.
 */
function isThisRepositorysOwnFile(where) {
  return where.startsWith(REPOSITORY_ROOT + '/') && !where.includes('/node_modules/');
}

/**
 * Whether the code that just read the environment is this repository's own.
 *
 * The stack is taken here rather than in a helper of its own, and that is load
 * bearing: `Error.captureStackTrace` cuts exactly the one function it is given,
 * so another function standing between this one and the trap shifts every frame
 * below and leaves this file itself sitting where the reader should be, which
 * answers true for every reader there is. Taken structurally rather than off a
 * formatted stack, so nothing is parsed out of a string, and `Error` is put back
 * exactly as it was found, because a reading runs inside somebody else's
 * program.
 *
 * @returns True where the frame that made the read is a file of this repository
 *   outside `node_modules`, and false for every reader in a dependency, in Node
 *   itself, or with no file at all.
 */
function theReaderIsThisRepositorysOwnCode() {
  const wasPrepared = Error.prepareStackTrace;
  const wasLimited = Error.stackTraceLimit;
  Error.prepareStackTrace = (_, frames) => frames;
  Error.stackTraceLimit = FRAMES_TAKEN;
  const holder = {};
  Error.captureStackTrace(holder, theReaderIsThisRepositorysOwnCode);
  const frames = holder.stack;
  Error.prepareStackTrace = wasPrepared;
  Error.stackTraceLimit = wasLimited;

  const named = frames[THE_FRAME_THAT_READ]?.getFileName();
  return typeof named === 'string' ? isThisRepositorysOwnFile(asAPath(named)) : false;
}

/** Every name this machine really sets, taken before anything has read one. */
const setOnThisMachine = new Set(Object.keys(process.env));

process.env = new Proxy(process.env, {
  /**
   * Writes straight through to the real environment, and stops standing in for
   * a name once the run has set one itself.
   *
   * Named rather than left to the default, which would be wrong twice. An
   * ordinary assignment hands the write back to the receiver, which is this
   * proxy, and for a name that already exists that arrives as a descriptor
   * carrying a value and nothing else; Node's own `process.env` refuses one of
   * those with `ERR_INVALID_OBJECT_DEFINE_PROPERTY`, which is what took the
   * whole config evaluation down wherever `NODE_ENV` was already set, a test
   * runner included. Writing to the target instead is the ordinary assignment
   * this stands in the way of. And a name the run has just written is a name
   * this machine now sets, so it stops being stood in for.
   *
   * @param target - The real environment.
   * @param key - The name being written.
   * @param value - What to write.
   * @returns Whether the write landed.
   */
  set(target, key, value) {
    if (typeof key === 'string') {
      setOnThisMachine.add(key);
    }
    return Reflect.set(target, key, value);
  },
  get(target, key) {
    if (
      typeof key === 'string' &&
      !setOnThisMachine.has(key) &&
      theReaderIsThisRepositorysOwnCode()
    ) {
      return MARK + key;
    }
    return Reflect.get(target, key);
  },
  /**
   * Reports every name the read above stands in for as present, on the read
   * trap's own condition.
   *
   * Named rather than left to the default, because without it membership and
   * value part company: `process.env.EAS_BUILD_ID` comes back stood in for while
   * `'EAS_BUILD_ID' in process.env` comes back false, so a config that asked
   * whether a name was there before reading it would take the developer
   * machine's branch under both readings, the two hashes would agree, and the
   * build would still be refused at `CONFIGURE_EXPO_UPDATES`. A worker that
   * really sets the name answers both ways, so this does too.
   *
   * @param target - The real environment.
   * @param key - The name being asked about.
   * @returns Whether the environment holds that name, standing in where it does not.
   */
  has(target, key) {
    if (
      typeof key === 'string' &&
      !setOnThisMachine.has(key) &&
      theReaderIsThisRepositorysOwnCode()
    ) {
      return true;
    }
    return Reflect.has(target, key);
  },
  /**
   * Describes every name the read above stands in for, on the read trap's own
   * condition, as the ordinary writable and enumerable value a real one is.
   *
   * The condition is shared with the other two traps rather than naming the
   * sentinel alone, so the three ways of asking the same question cannot answer
   * differently for a reader that reaches all three. The sentinel keeps its
   * answer by falling under that condition, because this machine does not set
   * it either. Safe on an extensible target, which `process.env` is, and no
   * reader learns a name from this that did not already ask, because `ownKeys`
   * is left alone and the one name a wholesale copy carries is still the
   * sentinel.
   *
   * It does not reach `Object.hasOwn` or `hasOwnProperty`, and no condition
   * here can: both are builtins whose own frame names no file, so the reader
   * check below sees a caller from outside this repository whoever wrote the
   * call. That limit is stated with the rest of them above the tests in
   * `fingerprint-off-the-build-worker.test.ts` rather than left to be
   * discovered, and the witness at the foot of this file records it so it
   * cannot quietly become false.
   *
   * @param target - The real environment.
   * @param key - The name being asked about.
   * @returns Its descriptor, stood in for where this machine has no such name.
   */
  getOwnPropertyDescriptor(target, key) {
    if (
      typeof key === 'string' &&
      !setOnThisMachine.has(key) &&
      theReaderIsThisRepositorysOwnCode()
    ) {
      return {
        value: MARK + key,
        writable: true,
        enumerable: true,
        configurable: true,
      };
    }
    return Reflect.getOwnPropertyDescriptor(target, key);
  },
  ownKeys(target) {
    const named = Reflect.ownKeys(target);
    return theReaderIsThisRepositorysOwnCode()
      ? [...named, A_NAME_THIS_MACHINE_DOES_NOT_SET]
      : named;
  },
});

// Written after the stand-in is in place, so a record is this file having run
// to the end rather than having merely started. A throw here is the right
// answer: the path is one the reading chose, and a record that quietly failed
// to be written is the silence this whole arrangement exists to remove.
if (A_RECORD_OF_LOADING) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Node loads this file as a CommonJS preload, where `require` is the only way to reach a module, and it is loaded inside the branch so a run that asked for no record loads nothing.
  require('node:fs').appendFileSync(A_RECORD_OF_LOADING, WHAT_ONE_LOAD_RECORDS);
}

/**
 * Which argument names the variable to answer for, when this runs as a program.
 *
 * Node, then this file, then the name.
 */
const ARGUMENT_WITH_THE_NAME = 2;

// Run as a program rather than preloaded, this file is its own witness: it
// writes back what it answers for the name it is given, once as read by this
// repository's own code and once as read by something that is not, and the
// reading asks it before believing anything the stand-in did or did not find.
//
// Without that the one silent failure is left open. A stand-in that answered
// nothing at all, because a path stopped comparing or a frame stopped being
// reported, would leave both readings in
// `fingerprint-off-the-build-worker.test.ts` agreeing over nothing, and a guard
// that passes for the wrong reason is worse than no guard. The opposite fault,
// a stand-in that answers everywhere, needs no witness because it is already
// loud: `@expo/env` reads `EXPO_NO_DOTENV` through `getenv.boolish` and throws
// on a value that is not a boolean, so the config stops evaluating and the
// reading says so. Delivery through `NODE_OPTIONS` is witnessed by the record
// above instead, because Node refusing to start on a `--require` it cannot
// resolve covers a bad path and says nothing about a child that never inherited
// the flag.
//
// Four answers rather than one, because the proxy has that many legs a reading
// depends on and a leg nothing asks about is a leg that can stop guarding in
// silence. The value is the read trap, the presence is the membership trap
// beside it, the wholesale copy is the `ownKeys` leg, which is the only one
// that can carry a name nobody asked for, and whether the name is held as the
// environment's own is the descriptor trap.
//
// That fourth answer is false on both sides today and is recorded anyway,
// because it is a stated limit rather than a defect: `Object.hasOwn` is a
// builtin whose own frame names no file, so it reads as a caller from outside
// this repository however it is written, exactly as `Object.keys` does. It is
// recorded so the day that stops being true a test says so rather than a list
// of blind spots quietly going stale.
//
// Each answer is made twice. The reads made as this repository are made by this
// file, which is a file of this repository. The reads made as anybody else go
// through a bound builtin handed to `map`, whose own frame names no file at all,
// which is what a native caller looks like from here and is the branch that
// keeps one out.
//
// The wholesale copy is written as a spread on this side, because that is the
// shape `resolveBuildEnv` in `build-env.ts` really makes and the shape the
// `ownKeys` leg exists for. It is deliberately not `Object.keys`: a builtin's
// own frame names no file, so `Object.keys(process.env)` reads as a caller from
// outside this repository however it is written, which is the same reason the
// other side can ask with `Reflect.ownKeys`.
if (require.main === module) {
  const asked = process.argv[ARGUMENT_WITH_THE_NAME] ?? '';
  const copiedWholesale = { ...process.env };
  const copiedByAnybodyElse = [process.env].map(Reflect.ownKeys.bind(null))[0];
  process.stdout.write(
    JSON.stringify({
      toThisRepository: {
        value: process.env[asked] ?? '',
        present: asked in process.env,
        aWholesaleCopyCarriesTheNameNoMachineSets:
          A_NAME_THIS_MACHINE_DOES_NOT_SET in copiedWholesale,
        heldAsTheEnvironmentsOwn: Object.hasOwn(process.env, asked),
      },
      toAnybodyElse: {
        value: [asked].map(Reflect.get.bind(null, process.env))[0] ?? '',
        present: [asked].map(Reflect.has.bind(null, process.env))[0],
        aWholesaleCopyCarriesTheNameNoMachineSets: copiedByAnybodyElse.includes(
          A_NAME_THIS_MACHINE_DOES_NOT_SET,
        ),
        heldAsTheEnvironmentsOwn: [asked].map(Object.hasOwn.bind(null, process.env))[0],
      },
    }),
  );
}
