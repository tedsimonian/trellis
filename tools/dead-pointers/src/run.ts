import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { MIGRATIONS_PATH_PREFIX } from '@trellis/config';

const DOCUMENT = /(?<![\w./-])(?:[\w.-]+\/)*[\w-]+\.md|(?<![\w./-])decisions\/\d{4}/g;

const EXTENSIONS = ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'sql', 'yml', 'yaml', 'sh', 'toml'];

const COMPILED = '.js';

const SPECIFIER = /\bfrom\s*['"][^'"]*['"]|require\s*\(\s*['"]|^\s*import\s*['"]/;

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
  const alternation = EXTENSIONS.filter(
    (extension) => `.${extension}` === COMPILED || carried.has(extension),
  ).join('|');
  return new RegExp(
    String.raw`(?<![\w./-])(?:[\w.-]+/)+[\w.-]+\.(?:` + alternation + String.raw`)(?![\w/-])`,
    'g',
  );
}

/** Says whether a file is a migration. A migration is what the hosted database ran, so it is never rewritten to follow a move and its pointers go unchecked. */
function isMigration(file: string): boolean {
  return file.startsWith(MIGRATIONS_PATH_PREFIX);
}

function resolves(tree: Tree, candidate: string, from: string): boolean {
  if (tree.entries.has(candidate)) return true;
  return tree.entries.has(path.posix.join(path.posix.dirname(from), candidate));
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
  const filesSharingTheEnding = Math.max(
    ...endings(candidate).map((ending) => matches(tree, ending)),
  );
  if (filesSharingTheEnding < 2) return '';
  return ` — a suffix of ${String(filesSharingTheEnding)} tracked files`;
}

function points(tree: Tree, candidate: string, from: string): boolean {
  return endings(candidate).some((ending) => resolves(tree, ending, from) || alone(tree, ending));
}

type Named = Map<string, Set<string>>;

interface Scan {
  readonly dead: Named;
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
    addNamed(scan.dead, candidate, file);
  }
}

function proseOf(text: string): string {
  return text
    .split('\n')
    .map((line) => (SPECIFIER.test(line) ? '' : line))
    .join('\n');
}

function scanSource(scan: Scan, tree: Tree, file: string, candidate: string): void {
  if (path.posix.normalize(candidate).split('/').includes('dist')) return;
  scan.counted.source += 1;
  if (points(tree, candidate, file)) return;
  addNamed(scan.dead, `${candidate}${ambiguity(tree, candidate)}`, file);
}

function scanSources(scan: Scan, tree: Tree, source: RegExp, file: string, text: string): void {
  if (PATTERNS.has(path.posix.basename(file))) return;
  for (const match of proseOf(text).matchAll(source)) scanSource(scan, tree, file, match[0]);
}

function scanTree(root: string, tree: Tree): Scan {
  const scan: Scan = { dead: new Map(), counted: { document: 0, source: 0 }, read: 0 };
  const source = sourcePattern(tree.tracked);
  for (const file of tree.tracked.filter((entry) => !isMigration(entry))) {
    const text = readText(root, file);
    if (text === null) continue;
    scan.read += 1;
    scanDocuments(scan, tree, file, text);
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

function reportDead(scan: Scan): number {
  if (scan.dead.size === 0) return SUCCESS;
  console.error('\nPointed at and not resolved to one file in the repository:\n');
  console.error(namedLines(scan.dead));
  console.error(
    '\nA pointer to something that no longer exists is worse than no pointer: it sends a ' +
      'reader looking for what was deleted or moved, and nothing tells them it went.\n\n' +
      'Rewrite it to name what exists now, or delete it. If it should come back, bring it back. ' +
      'One shown as a suffix of several tracked files is here more than once: write enough of ' +
      'the path to name one of them.',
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

  return Promise.resolve(Math.max(reportShapes(scan), reportDead(scan)));
}
