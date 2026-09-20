import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const DOCUMENT = /(?<![\w./-])(?:[\w.-]+\/)*[\w-]+\.md|(?<![\w./-])decisions\/\d{4}/g;

// The upper bound on what may be read as a source pointer, not the list that is read.
const EXTENSIONS = ['ts', 'tsx', 'js', 'mjs', 'cjs', 'json', 'sql', 'yml', 'yaml', 'sh', 'toml'];

// NodeNext writes the specifier of a TypeScript module with a .js suffix.
const COMPILED = '.js';

const SPECIFIER = /\bfrom\s*['"][^'"]*['"]|require\s*\(\s*['"]|^\s*import\s*['"]/;

const NUMBERED = /^decisions\/\d{4}$/;

// A pattern file lists globs, not pointers, and a glob names nothing on its own.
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

function named(candidate: string): boolean {
  if (entries.has(candidate)) return true;
  if (!NUMBERED.test(candidate)) return false;
  return [...entries].some((entry) => entry.startsWith(`${candidate}-`));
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
    let where = dead.get(candidate);
    if (!where) dead.set(candidate, (where = new Set()));
    where.add(file);
  }

  // A record is a snapshot, so AGENTS.md rules its paths are never updated when a file moves.
  if (file.startsWith('decisions/') || PATTERNS.has(path.posix.basename(file))) continue;

  // tools/cycles resolves every import and fails on one it cannot, so an import is not a pointer.
  const prose = text
    .split('\n')
    .map((line) => (SPECIFIER.test(line) ? '' : line))
    .join('\n');

  for (const match of prose.matchAll(SOURCE)) {
    const candidate = match[0];
    // A build output is never tracked, so a path through one can never name a file here.
    if (path.posix.normalize(candidate).split('/').includes('dist')) continue;
    counted.source += 1;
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
      'One shown as a suffix of several tracked files is here more than once: write enough of ' +
      'the path to name one of them.',
  );
  process.exitCode = 1;
}
