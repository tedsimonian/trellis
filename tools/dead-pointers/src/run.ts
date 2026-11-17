import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { MIGRATIONS_PATH_PREFIX, isNewMigrationFile } from '@trellis/config';

// Which shapes this reads and which it refuses: decisions/0009.
const DOCUMENT = /(?<![\w./-])(?:[\w.-]+\/)*[\w-]+\.md|(?<![\w./-])decisions\/\d{4}/g;

const SPELLED_NUMBER = /\bdecision\s+\d{4}\b/gi;

const TYPESCRIPT_FILE = /\.tsx?$/;

const EXTENSIONS = ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'sql', 'yml', 'yaml', 'sh', 'toml'];

const COMPILED = '.js';

const SPECIFIER = /\bfrom\s*['"][^'"]*['"]|require\s*\(\s*['"]|^\s*import\s*['"]/;

const HISTORY_PREFIXES = ['decisions/', MIGRATIONS_PATH_PREFIX];

const NUMBERED = /^decisions\/\d{4}$/;

const RECORD_NUMBER = /^decisions\/(\d{4})-[^/]+\.md$/;

const PATTERNS = new Set(['.gitignore', '.vercelignore', '.prettierignore']);

interface Tree {
  readonly tracked: readonly string[];
  readonly entries: ReadonlySet<string>;
}

const SUCCESS = 0;
const FAILURE = 1;

/**
 * Matches a source path with an ending some tracked file carries. It always matches a `.js` path,
 * which earns its place by resolving to a `.ts` or `.tsx` file rather than to a tracked `.js` one.
 */
function sourcePattern(tracked: readonly string[]): RegExp {
  const carried = new Set(tracked.map((entry) => path.posix.extname(entry).slice(1)));
  // A .js pointer earns its place by expanding to .ts and .tsx, not by a tracked .js file.
  const alternation = EXTENSIONS.filter(
    (extension) => `.${extension}` === COMPILED || carried.has(extension),
  ).join('|');
  return new RegExp(
    String.raw`(?<![\w./-])(?:[\w.-]+/)+[\w.-]+\.(?:` + alternation + String.raw`)(?![\w/-])`,
    'g',
  );
}

function isHistory(file: string): boolean {
  return HISTORY_PREFIXES.some((prefix) => file.startsWith(prefix));
}

function isNewMigration(file: string): boolean {
  return file.startsWith(MIGRATIONS_PATH_PREFIX) && isNewMigrationFile(path.posix.basename(file));
}

function recordsNumbered(tree: Tree, candidate: string): readonly string[] {
  if (!NUMBERED.test(candidate)) return [];
  return tree.tracked.filter((entry) => entry.startsWith(`${candidate}-`));
}

function named(tree: Tree, candidate: string): boolean {
  if (tree.entries.has(candidate)) return true;
  return recordsNumbered(tree, candidate).length === 1;
}

function recordNumber(entry: string): string | undefined {
  return RECORD_NUMBER.exec(entry)?.[1];
}

function sharedNumbers(tree: Tree): readonly string[] {
  const numbers = tree.tracked.map(recordNumber).filter((number) => number !== undefined);
  return [...new Set(numbers.filter((number, at) => numbers.indexOf(number) !== at))];
}

function shared(tree: Tree, candidate: string): string {
  const records = recordsNumbered(tree, candidate);
  if (records.length < 2) return '';
  return ` — names ${String(records.length)} records: ${records.join(', ')}`;
}

function resolves(tree: Tree, candidate: string, from: string): boolean {
  if (named(tree, candidate)) return true;
  return named(tree, path.posix.join(path.posix.dirname(from), candidate));
}

function endings(candidate: string): readonly string[] {
  const normal = path.posix.normalize(candidate);
  if (!normal.endsWith(COMPILED)) return [normal];
  const stem = normal.slice(0, -COMPILED.length);
  return [normal, `${stem}.ts`, `${stem}.tsx`];
}

function matches(tree: Tree, ending: string): number {
  return tree.tracked.filter((entry) => entry === ending || entry.endsWith(`/${ending}`)).length;
}

function alone(tree: Tree, ending: string): boolean {
  return matches(tree, ending) === 1;
}

function ambiguity(tree: Tree, candidate: string): string {
  const held = Math.max(...endings(candidate).map((ending) => matches(tree, ending)));
  if (held < 2) return '';
  return ` — a suffix of ${String(held)} tracked files`;
}

function points(tree: Tree, candidate: string, from: string): boolean {
  return endings(candidate).some((ending) => resolves(tree, ending, from) || alone(tree, ending));
}

type Named = Map<string, Set<string>>;

interface Scan {
  readonly dead: Named;
  readonly spelledNumber: Named;
  readonly sourceInNewMigration: Named;
  readonly counted: { document: number; source: number };
  read: number;
}

function addNamed(named: Named, candidate: string, file: string): void {
  const where = named.get(candidate) ?? new Set<string>();
  where.add(file);
  named.set(candidate, where);
}

function readText(root: string, file: string): string | null {
  try {
    const text = readFileSync(path.join(root, file), 'utf8');
    return text.includes('\0') ? null : text;
  } catch {
    return null;
  }
}

function scanDocuments(scan: Scan, tree: Tree, file: string, text: string): void {
  for (const match of text.matchAll(DOCUMENT)) {
    const candidate = match[0];
    scan.counted.document += 1;
    if (resolves(tree, candidate, file)) continue;
    addNamed(scan.dead, `${candidate}${shared(tree, candidate)}`, file);
  }
}

function scanSpelledNumbers(scan: Scan, file: string, text: string): void {
  if (!TYPESCRIPT_FILE.test(file)) return;
  for (const match of text.matchAll(SPELLED_NUMBER)) addNamed(scan.spelledNumber, match[0], file);
}

function proseOf(text: string): string {
  return text
    .split('\n')
    .map((line) => (SPECIFIER.test(line) ? '' : line))
    .join('\n');
}

function isScannedForSources(file: string): boolean {
  if (PATTERNS.has(path.posix.basename(file))) return false;
  return !isHistory(file) || isNewMigration(file);
}

function scanSource(scan: Scan, tree: Tree, file: string, candidate: string): void {
  if (path.posix.normalize(candidate).split('/').includes('dist')) return;
  scan.counted.source += 1;
  if (isNewMigration(file)) {
    addNamed(scan.sourceInNewMigration, candidate, file);
    return;
  }
  if (points(tree, candidate, file)) return;
  addNamed(scan.dead, `${candidate}${ambiguity(tree, candidate)}`, file);
}

function scanSources(scan: Scan, tree: Tree, source: RegExp, file: string, text: string): void {
  if (!isScannedForSources(file)) return;
  for (const match of proseOf(text).matchAll(source)) scanSource(scan, tree, file, match[0]);
}

function scanTree(root: string, tree: Tree): Scan {
  const scan: Scan = {
    dead: new Map(),
    spelledNumber: new Map(),
    sourceInNewMigration: new Map(),
    counted: { document: 0, source: 0 },
    read: 0,
  };
  const source = sourcePattern(tree.tracked);
  for (const file of tree.tracked) {
    const text = readText(root, file);
    if (text === null) continue;
    scan.read += 1;
    scanDocuments(scan, tree, file, text);
    scanSpelledNumbers(scan, file, text);
    scanSources(scan, tree, source, file, text);
  }
  return scan;
}

function namedLines(named: Named): string {
  return [...named]
    .map(([candidate, where]) => `  ${candidate}\n    named by ${[...where].sort().join(', ')}`)
    .sort()
    .join('\n');
}

function reportShapes(scan: Scan): number {
  console.log(
    `Checked ${String(scan.counted.document)} document pointers and ${String(scan.counted.source)} source ` +
      `pointers across ${String(scan.read)} files.`,
  );
  if (scan.counted.document > 0 && scan.counted.source > 0) return SUCCESS;
  console.error(
    '\nOne of the two shapes matched nothing, which means this check would pass ' +
      'without looking at half of what it covers.',
  );
  return FAILURE;
}

function reportSharedNumbers(tree: Tree): number {
  const duplicated = sharedNumbers(tree);
  if (duplicated.length === 0) return SUCCESS;
  console.error('\nDecision records that share a number:\n');
  for (const number of duplicated) {
    const records = tree.tracked.filter((entry) => recordNumber(entry) === number);
    console.error(`  ${number}: ${records.join(', ')}`);
  }
  console.error('\nA number names one record. Give the later record the next free number on main.');
  return FAILURE;
}

function reportSpelledNumbers(scan: Scan): number {
  if (scan.spelledNumber.size === 0) return SUCCESS;
  console.error('\nA TypeScript file names a decision record in a shape this check cannot read:\n');
  console.error(namedLines(scan.spelledNumber));
  console.error('\nWrite `decisions/NNNN` so the number is checked against the records.');
  return FAILURE;
}

function reportSourceInNewMigration(scan: Scan): number {
  if (scan.sourceInNewMigration.size === 0) return SUCCESS;
  console.error('\nA migration after the newest applied one names a source file:\n');
  console.error(namedLines(scan.sourceInNewMigration));
  console.error(
    '\nA migration is history the day it is applied, and a file move never edits history. ' +
      'Name a decision record, `decisions/NNNN`, and put the file in that.',
  );
  return FAILURE;
}

function reportDead(scan: Scan): number {
  if (scan.dead.size === 0) return SUCCESS;
  console.error('\nPointed at and not resolved to one file in the repository:\n');
  console.error(namedLines(scan.dead));
  console.error(
    '\nA pointer to something that no longer exists is worse than no pointer: it sends a ' +
      'reader looking for what was deleted or moved, and nothing tells them it went.\n\n' +
      'Rewrite it to name what exists now, or delete it. If it should come back, bring it back. ' +
      'One shown as a suffix of several tracked files is here more than once, and a decision ' +
      'number shown as naming several records is shared: write enough of the path, or the full ' +
      'record file name, to name one of them.',
  );
  return FAILURE;
}

export function run(): Promise<number> {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const tree: Tree = { tracked, entries: new Set(tracked) };
  const scan = scanTree(root, tree);

  const exitCodes = [
    reportShapes(scan),
    reportSharedNumbers(tree),
    reportSpelledNumbers(scan),
    reportSourceInNewMigration(scan),
    reportDead(scan),
  ];
  return Promise.resolve(Math.max(...exitCodes));
}
