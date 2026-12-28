import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const SKILL_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SKILL_DIR, '../../..');

const TLA_TOOLS_URL =
  'https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar';
const TLA_TOOLS_SHA256 =
  '936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88';
const TLA_TOOLS_FILE = 'tla2tools-1.7.4.jar';

const CLOCK_FILE = 'apps/engine/src/clock.ts';
const HANDLER_FILES = [
  'apps/engine/src/functions/daily-pass.ts',
  'apps/engine/src/functions/daily-digest.ts',
  'apps/engine/src/functions/forecast-changed.ts',
  'apps/engine/src/functions/pull-sensor-days.ts',
];
const DAILY_PASS_FILE = 'apps/engine/src/functions/daily-pass.ts';
const FAIL_CALLS = ['failOnFailedSpaces(', 'failOnSkippedCrops('];

const ENGINE_CLOCK_CACHE = path.join(tmpdir(), 'trellis-engine-clock');

/**
 * Reads a repo file as UTF-8.
 *
 * @param relative - path from the repository root
 */
function readRepo(relative) {
  return readFileSync(path.join(REPO_ROOT, relative), 'utf8');
}

/**
 * Returns the body of a named function, or null when the file has no such function.
 *
 * @param source - the file text
 * @param name - the function name
 */
function functionBody(source, name) {
  const start = source.indexOf(`function ${name}`);
  if (start < 0) return null;
  const open = source.indexOf('{', start);
  if (open < 0) return null;
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    const char = source[index];
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open, index + 1);
    }
  }
  return null;
}

/**
 * Collects every `step.run(...)` argument list in a file, using brace and parenthesis depth.
 *
 * @param source - the file text
 */
function stepRunCalls(source) {
  const calls = [];
  const marker = 'step.run(';
  let from = 0;
  while (from < source.length) {
    const start = source.indexOf(marker, from);
    if (start < 0) break;
    let depth = 0;
    let index = start + marker.length - 1;
    for (; index < source.length; index += 1) {
      const char = source[index];
      if (char === '(') depth += 1;
      if (char === ')') {
        depth -= 1;
        if (depth === 0) {
          calls.push(source.slice(start, index + 1));
          break;
        }
      }
    }
    from = start + marker.length;
  }
  return calls;
}

/**
 * Says whether a wall-clock read sits inside `step.run` in `readClock`.
 */
function clockSitsInsideStep() {
  const source = readRepo(CLOCK_FILE);
  const body = functionBody(source, 'readClock');
  if (body === null) return false;
  if (!body.includes('step.run(')) return false;
  const withoutStep = body.replaceAll(/step\.run\([\s\S]*?\)/g, '');
  return !withoutStep.includes('now(') && !withoutStep.includes('new Date()');
}

/**
 * Reports handler files that read the clock, skip `readClock`, or call `now` themselves.
 */
function handlerFaults() {
  const faults = [];
  for (const file of HANDLER_FILES) {
    const source = readRepo(file);
    if (!source.includes('readClock(step)')) {
      faults.push(`${file} does not read the clock through readClock(step).`);
    }
    if (source.includes('now(') || source.includes('new Date()') || source.includes('Date.now')) {
      faults.push(`${file} reads the wall clock itself.`);
    }
    const runs = stepRunCalls(source);
    if (runs.length === 0) {
      faults.push(`${file} has no step.run.`);
    }
  }
  return faults;
}

/**
 * Reports a daily-pass failure throw that sits inside a `step.run`.
 */
function failInsideStepFaults() {
  const source = readRepo(DAILY_PASS_FILE);
  const runs = stepRunCalls(source).join('\n');
  return FAIL_CALLS.filter((call) => runs.includes(call)).map(
    (call) => `${DAILY_PASS_FILE} calls ${call} inside step.run.`,
  );
}

/**
 * Downloads the pinned TLC jar when the cache does not already hold it.
 */
async function tlaToolsJar() {
  mkdirSync(ENGINE_CLOCK_CACHE, { recursive: true });
  const jar = path.join(ENGINE_CLOCK_CACHE, TLA_TOOLS_FILE);
  if (existsSync(jar) && sha256Of(jar) === TLA_TOOLS_SHA256) return jar;
  const response = await fetch(TLA_TOOLS_URL);
  if (!response.ok || response.body === null) {
    throw new Error(`Could not download TLC from ${TLA_TOOLS_URL}.`);
  }
  await pipeline(response.body, createWriteStream(jar));
  if (sha256Of(jar) !== TLA_TOOLS_SHA256) {
    throw new Error('The downloaded TLC jar does not match the pinned checksum.');
  }
  return jar;
}

/**
 * Hashes a file with SHA-256.
 *
 * @param file - the file to hash
 */
function sha256Of(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

/**
 * Writes a TLC config whose ClockInsideStep constant follows the source scan.
 *
 * @param clockInsideStep - whether readClock reads the wall clock inside step.run
 * @param folder - the scratch folder that holds the spec copy
 */
function writeConfig(clockInsideStep, folder) {
  const flag = clockInsideStep ? 'TRUE' : 'FALSE';
  writeFileSync(
    path.join(folder, 'EngineClock.cfg'),
    [
      'SPECIFICATION Spec',
      'CONSTANTS',
      `    ClockInsideStep = ${flag}`,
      '    Spaces = {s1, s2}',
      '    MaxClock = 3',
      'INVARIANT SameInstant',
      'CHECK_DEADLOCK FALSE',
      '',
    ].join('\n'),
  );
}

const REPLAY_SCRIPT = `
import { readClock } from './apps/engine/src/clock.ts';

const FIRST_INSTANT = '2026-04-01T05:00:00.000Z';
const LATER_INSTANT = '2026-04-01T06:00:00.000Z';
const memo = new Map();
let wall = FIRST_INSTANT;
const RealDate = Date;

globalThis.Date = class extends RealDate {
  constructor(value) {
    if (value === undefined) super(wall);
    else super(value);
  }
  static now() {
    return new RealDate(wall).getTime();
  }
};

const step = {
  run: async (id, handler) => {
    const held = memo.get(id);
    if (held !== undefined) return held;
    const value = handler();
    memo.set(id, value);
    return value;
  },
};

const first = await readClock(step);
wall = LATER_INSTANT;
const replayed = await readClock(step);
globalThis.Date = RealDate;

if (first.toISOString() !== replayed.toISOString()) {
  console.error(
    'readClock returned ' + first.toISOString() + ' and then ' + replayed.toISOString() + ' on replay.',
  );
  process.exit(1);
}

console.log('readClock held ' + first.toISOString() + ' across a replay.');
`;

/**
 * Replays the real readClock across two invocations with a later wall clock.
 */
function replayRealClock() {
  const result = spawnSync(
    process.execPath,
    ['--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', REPLAY_SCRIPT],
    { encoding: 'utf8', cwd: REPO_ROOT },
  );
  if (result.status !== 0) {
    process.stderr.write(result.stdout);
    process.stderr.write(result.stderr);
    return false;
  }
  process.stdout.write(result.stdout);
  return true;
}

/**
 * Runs TLC on EngineClock and returns whether SameInstant held.
 *
 * @param jar - the TLC jar
 * @param clockInsideStep - the constant TLC should check
 */
function runTlc(jar, clockInsideStep) {
  mkdirSync(ENGINE_CLOCK_CACHE, { recursive: true });
  const folder = path.join(ENGINE_CLOCK_CACHE, 'run');
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    path.join(folder, 'EngineClock.tla'),
    readFileSync(path.join(SKILL_DIR, 'EngineClock.tla')),
  );
  writeConfig(clockInsideStep, folder);
  const result = spawnSync(
    'java',
    [
      '-XX:+UseParallelGC',
      '-cp',
      jar,
      'tlc2.TLC',
      '-config',
      path.join(folder, 'EngineClock.cfg'),
      path.join(folder, 'EngineClock.tla'),
    ],
    { encoding: 'utf8' },
  );
  const output = `${result.stdout}${result.stderr}`;
  const traceFile = path.join(ENGINE_CLOCK_CACHE, 'tlc.out');
  writeFileSync(traceFile, output);
  process.stdout.write(output);
  console.log(`TLC output written to ${traceFile}`);
  return result.status === 0 && output.includes('No error has been found');
}

const faults = [...handlerFaults(), ...failInsideStepFaults()];
const clockInsideStep = clockSitsInsideStep();
if (!clockInsideStep) {
  faults.push(`${CLOCK_FILE}: readClock does not read the wall clock inside step.run.`);
}

for (const fault of faults) console.error(fault);

const replayHeld = replayRealClock();
const jar = await tlaToolsJar();
const tlcHeld = runTlc(jar, clockInsideStep);

if (faults.length > 0 || !replayHeld || !tlcHeld) {
  console.error('The engine clock check failed.');
  process.exit(1);
}

console.log('The engine clock check held.');
