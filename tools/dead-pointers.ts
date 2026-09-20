import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const DOCUMENT = /(?<![\w./-])(?:[\w.-]+\/)*[\w-]+\.md|(?<![\w./-])decisions\/\d{4}/g;

const SOURCE =
  /(?<![\w./-])(?:[\w.-]+\/)+[\w.-]+\.(?:tsx?|jsx?|mjs|cjs|json|sql|ya?ml|sh|toml)(?![\w/-])/g;

// NodeNext writes the specifier of a TypeScript module with a .js suffix.
const COMPILED = /\.(js|jsx)$/;

const SPECIFIER = /\bfrom\s*['"][^'"]*['"]|require\s*\(\s*['"]|^\s*import\s*['"]/;

const NUMBERED = /^decisions\/\d{4}$/;

// A pattern file lists globs, not pointers, and a glob names nothing on its own.
const PATTERNS = new Set(['.gitignore', '.vercelignore', '.prettierignore', '.eslintignore']);

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

const entries = new Set(tracked);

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
  if (!COMPILED.test(normal)) return [normal];
  return [normal, normal.replace(COMPILED, '.ts'), normal.replace(COMPILED, '.tsx')];
}

function alone(ending: string): boolean {
  const named = tracked.filter((entry) => entry === ending || entry.endsWith(`/${ending}`));
  return named.length === 1;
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
    let where = dead.get(candidate);
    if (!where) dead.set(candidate, (where = new Set()));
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
  console.error('\nPointed at and not in the repository:\n');
  console.error(lines.join('\n'));
  console.error(
    '\nA pointer to something that no longer exists is worse than no pointer: it sends a ' +
      'reader looking for what was deleted or moved, and nothing tells them it went.\n\n' +
      'Rewrite it to name what exists now, or delete it. If it should come back, bring it back.',
  );
  process.exitCode = 1;
}
