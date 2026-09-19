import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const READABLE = /\.(ts|tsx|js|jsx|mjs|cjs|json|md|sql|ya?ml|html|txt)$/;

// A document this repository points at: a markdown file under a known top-level directory,
// or a decision record cited by its number, which is the form the comment rule asks for.
const POINTER =
  /(?<![\w./@-])(?:apps|packages|tools|data|supabase|docs|scripts)\/[\w./-]+\.md|(?<![\w./@-])decisions\/\d{4}[\w./-]*|(?<![\w./@-])[A-Z][\w-]*\.md/g;

const TRAILING = /[.,;:)\]}'"`]+$/;

const SKIP = new Set(['pnpm-lock.yaml']);

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

const entries = new Set(tracked);

function named(candidate: string): boolean {
  if (entries.has(candidate)) return true;
  return [...entries].some((entry) => entry.startsWith(`${candidate}-`));
}

function resolves(candidate: string, from: string): boolean {
  if (named(candidate)) return true;
  return named(path.posix.join(path.posix.dirname(from), candidate));
}

const files = tracked.filter(
  (file) => READABLE.test(file) && !file.includes('/generated/') && !SKIP.has(file),
);

if (files.length === 0) {
  console.error(
    'No files to check. Nothing readable is tracked, which means this check would pass ' +
      'without looking at anything.',
  );
  process.exit(1);
}

const dead = new Map<string, Set<string>>();
let looked = 0;

for (const file of files) {
  let text: string;
  try {
    text = readFileSync(path.join(root, file), 'utf8');
  } catch {
    continue;
  }
  for (const match of text.matchAll(POINTER)) {
    const candidate = match[0].replace(TRAILING, '');
    looked += 1;
    if (resolves(candidate, file)) continue;
    let where = dead.get(candidate);
    if (!where) dead.set(candidate, (where = new Set()));
    where.add(file);
  }
}

console.log(`Checked ${String(looked)} document pointers across ${String(files.length)} files.`);

if (dead.size > 0) {
  const lines = [...dead]
    .map(([candidate, where]) => `  ${candidate}\n    named by ${[...where].sort().join(', ')}`)
    .sort();
  console.error('\nPointed at and not in the repository:\n');
  console.error(lines.join('\n'));
  console.error(
    '\nA pointer to a document that no longer exists is worse than no pointer: it sends a ' +
      'reader looking for something that was deleted, and nothing tells them it went.\n\n' +
      'Rewrite it to name what exists now, or delete it. If the document should come back, ' +
      'bring it back.',
  );
  process.exitCode = 1;
}
