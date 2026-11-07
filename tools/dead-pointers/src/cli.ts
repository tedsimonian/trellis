import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { MIGRATIONS_PATH_PREFIX, isNewMigrationFile } from '@trellis/config';

// Which shapes this reads and which it refuses: decisions/0009.
const DOCUMENT = /(?<![\w./-])(?:[\w.-]+\/)*[\w-]+\.md|(?<![\w./-])decisions\/\d{4}/g;

const SPELLED_NUMBER = /\bdecision\s+\d{4}\b/gi;

const TYPESCRIPT_FILE = /\.tsx?$/;

const EXTENSIONS = ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'sql', 'yml', 'yaml', 'sh', 'toml'];

// NodeNext writes the specifier of a TypeScript module with a .js suffix.
const COMPILED = '.js';

const SPECIFIER = /\bfrom\s*['"][^'"]*['"]|require\s*\(\s*['"]|^\s*import\s*['"]/;

const HISTORY_PREFIXES = ['decisions/', MIGRATIONS_PATH_PREFIX];

const NUMBERED = /^decisions\/\d{4}$/;

const RECORD_NUMBER = /^decisions\/(\d{4})-[^/]+\.md$/;

const PATTERNS = new Set(['.gitignore', '.vercelignore', '.prettierignore']);

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

const entries = new Set(tracked);

const carried = new Set(tracked.map((entry) => path.posix.extname(entry).slice(1)));

// A .js pointer earns its place by expanding to .ts and .tsx, not by a tracked .js file.
const alternation = EXTENSIONS.filter(
  (extension) => `.${extension}` === COMPILED || carried.has(extension),
).join('|');

const SOURCE = new RegExp(
  String.raw`(?<![\w./-])(?:[\w.-]+/)+[\w.-]+\.(?:` + alternation + String.raw`)(?![\w/-])`,
  'g',
);

function isHistory(file: string): boolean {
  return HISTORY_PREFIXES.some((prefix) => file.startsWith(prefix));
}

function isNewMigration(file: string): boolean {
  return file.startsWith(MIGRATIONS_PATH_PREFIX) && isNewMigrationFile(path.posix.basename(file));
}

function recordsNumbered(candidate: string): readonly string[] {
  if (!NUMBERED.test(candidate)) return [];
  return tracked.filter((entry) => entry.startsWith(`${candidate}-`));
}

function named(candidate: string): boolean {
  if (entries.has(candidate)) return true;
  return recordsNumbered(candidate).length === 1;
}

function recordNumber(entry: string): string | undefined {
  return RECORD_NUMBER.exec(entry)?.[1];
}

function sharedNumbers(): readonly string[] {
  const numbers = tracked.map(recordNumber).filter((number) => number !== undefined);
  return [...new Set(numbers.filter((number, at) => numbers.indexOf(number) !== at))];
}

function shared(candidate: string): string {
  const records = recordsNumbered(candidate);
  if (records.length < 2) return '';
  return ` — names ${String(records.length)} records: ${records.join(', ')}`;
}

function resolves(candidate: string, from: string): boolean {
  if (named(candidate)) return true;
  return named(path.posix.join(path.posix.dirname(from), candidate));
}

function endings(candidate: string): readonly string[] {
  const normal = path.posix.normalize(candidate);
  if (!normal.endsWith(COMPILED)) return [normal];
  const stem = normal.slice(0, -COMPILED.length);
  return [normal, `${stem}.ts`, `${stem}.tsx`];
}

function matches(ending: string): number {
  return tracked.filter((entry) => entry === ending || entry.endsWith(`/${ending}`)).length;
}

function alone(ending: string): boolean {
  return matches(ending) === 1;
}

function ambiguity(candidate: string): string {
  const held = Math.max(...endings(candidate).map(matches));
  if (held < 2) return '';
  return ` — a suffix of ${String(held)} tracked files`;
}

function points(candidate: string, from: string): boolean {
  return endings(candidate).some((ending) => resolves(ending, from) || alone(ending));
}

const dead = new Map<string, Set<string>>();
const spelledNumber = new Map<string, Set<string>>();
const sourceInNewMigration = new Map<string, Set<string>>();
const counted = { document: 0, source: 0 };
let read = 0;

for (const file of tracked) {
  let text: string;
  try {
    text = readFileSync(path.join(root, file), 'utf8');
  } catch {
    continue;
  }
  if (text.includes('\0')) continue;
  read += 1;

  for (const match of text.matchAll(DOCUMENT)) {
    const candidate = match[0];
    counted.document += 1;
    if (resolves(candidate, file)) continue;
    const shown = `${candidate}${shared(candidate)}`;
    let where = dead.get(shown);
    if (!where) dead.set(shown, (where = new Set()));
    where.add(file);
  }

  if (TYPESCRIPT_FILE.test(file)) {
    for (const match of text.matchAll(SPELLED_NUMBER)) {
      let where = spelledNumber.get(match[0]);
      if (!where) spelledNumber.set(match[0], (where = new Set()));
      where.add(file);
    }
  }

  if (PATTERNS.has(path.posix.basename(file))) continue;
  if (isHistory(file) && !isNewMigration(file)) continue;

  const prose = text
    .split('\n')
    .map((line) => (SPECIFIER.test(line) ? '' : line))
    .join('\n');

  for (const match of prose.matchAll(SOURCE)) {
    const candidate = match[0];
    if (path.posix.normalize(candidate).split('/').includes('dist')) continue;
    counted.source += 1;
    if (isNewMigration(file)) {
      let where = sourceInNewMigration.get(candidate);
      if (!where) sourceInNewMigration.set(candidate, (where = new Set()));
      where.add(file);
      continue;
    }
    if (points(candidate, file)) continue;
    const shown = `${candidate}${ambiguity(candidate)}`;
    let where = dead.get(shown);
    if (!where) dead.set(shown, (where = new Set()));
    where.add(file);
  }
}

console.log(
  `Checked ${String(counted.document)} document pointers and ${String(counted.source)} source ` +
    `pointers across ${String(read)} files.`,
);

if (counted.document === 0 || counted.source === 0) {
  console.error(
    '\nOne of the two shapes matched nothing, which means this check would pass ' +
      'without looking at half of what it covers.',
  );
  process.exitCode = 1;
}

const duplicated = sharedNumbers();

if (duplicated.length > 0) {
  console.error('\nDecision records that share a number:\n');
  for (const number of duplicated) {
    const records = tracked.filter((entry) => recordNumber(entry) === number);
    console.error(`  ${number}: ${records.join(', ')}`);
  }
  console.error('\nA number names one record. Give the later record the next free number on main.');
  process.exitCode = 1;
}

if (spelledNumber.size > 0) {
  const lines = [...spelledNumber]
    .map(([candidate, where]) => `  ${candidate}\n    named by ${[...where].sort().join(', ')}`)
    .sort();
  console.error('\nA TypeScript file names a decision record in a shape this check cannot read:\n');
  console.error(lines.join('\n'));
  console.error('\nWrite `decisions/NNNN` so the number is checked against the records.');
  process.exitCode = 1;
}

if (sourceInNewMigration.size > 0) {
  const lines = [...sourceInNewMigration]
    .map(([candidate, where]) => `  ${candidate}\n    named by ${[...where].sort().join(', ')}`)
    .sort();
  console.error('\nA migration after the newest applied one names a source file:\n');
  console.error(lines.join('\n'));
  console.error(
    '\nA migration is history the day it is applied, and a file move never edits history. ' +
      'Name a decision record, `decisions/NNNN`, and put the file in that.',
  );
  process.exitCode = 1;
}

if (dead.size > 0) {
  const lines = [...dead]
    .map(([candidate, where]) => `  ${candidate}\n    named by ${[...where].sort().join(', ')}`)
    .sort();
  console.error('\nPointed at and not resolved to one file in the repository:\n');
  console.error(lines.join('\n'));
  console.error(
    '\nA pointer to something that no longer exists is worse than no pointer: it sends a ' +
      'reader looking for what was deleted or moved, and nothing tells them it went.\n\n' +
      'Rewrite it to name what exists now, or delete it. If it should come back, bring it back. ' +
      'One shown as a suffix of several tracked files is here more than once, and a decision ' +
      'number shown as naming several records is shared: write enough of the path, or the full ' +
      'record file name, to name one of them.',
  );
  process.exitCode = 1;
}
