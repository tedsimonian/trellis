import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const POINTER = /(?<![\w./-])(?:[\w.-]+\/)*[\w-]+\.md|(?<![\w./-])decisions\/\d{4}/g;

const NUMBERED = /^decisions\/\d{4}$/;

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

const dead = new Map<string, Set<string>>();
let looked = 0;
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
  for (const match of text.matchAll(POINTER)) {
    const candidate = match[0];
    looked += 1;
    if (resolves(candidate, file)) continue;
    let where = dead.get(candidate);
    if (!where) dead.set(candidate, (where = new Set()));
    where.add(file);
  }
}

console.log(`Checked ${String(looked)} document pointers across ${String(read)} files.`);

if (looked === 0) {
  console.error(
    '\nNothing in the repository named a document, which means this check would pass ' +
      'without looking at anything.',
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
    '\nA pointer to a document that no longer exists is worse than no pointer: it sends a ' +
      'reader looking for something that was deleted, and nothing tells them it went.\n\n' +
      'Rewrite it to name what exists now, or delete it. If the document should come back, ' +
      'bring it back.',
  );
  process.exitCode = 1;
}
