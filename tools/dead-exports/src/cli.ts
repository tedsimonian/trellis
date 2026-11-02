import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const DECLARATION =
  /^export\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:const|let|var|function|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm;

const WORD = /[A-Za-z_$][\w$]*/g;

const READABLE = /\.(ts|tsx|js|jsx|mjs|cjs|json|md|sql|ya?ml|html|txt)$/;

const DECLARING = /^(apps|packages)\/[^/]+\/src\//;

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

function readOrSkip(file: string): string | null {
  try {
    return readFileSync(path.join(root, file), 'utf8');
  } catch {
    return null;
  }
}

const trackedFiles = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

const declaringFiles = trackedFiles.filter(
  (file) => DECLARING.test(file) && /\.tsx?$/.test(file) && !file.includes('/generated/'),
);

if (declaringFiles.length === 0) {
  console.error(
    'No files to check. Nothing under apps/*/src or packages/*/src is tracked, which means ' +
      'this check would pass without looking at anything.',
  );
  process.exit(1);
}

const homes = new Map<string, Set<string>>();
for (const file of declaringFiles) {
  const text = readOrSkip(file);
  if (text === null) continue;
  for (const match of text.matchAll(DECLARATION)) {
    const name = match[1];
    if (name === undefined) continue;
    let where = homes.get(name);
    if (!where) homes.set(name, (where = new Set()));
    where.add(file);
  }
}

const atHome = new Map<string, number>();
const namedElsewhere = new Set<string>();
for (const file of trackedFiles) {
  if (!READABLE.test(file)) continue;
  const text = readOrSkip(file);
  if (text === null) continue;
  for (const word of text.match(WORD) ?? []) {
    const where = homes.get(word);
    if (where === undefined) continue;
    if (where.has(file)) atHome.set(word, (atHome.get(word) ?? 0) + 1);
    else namedElsewhere.add(word);
  }
}

const dead: string[] = [];
for (const [name, where] of homes) {
  if (namedElsewhere.has(name)) continue;
  if ((atHome.get(name) ?? 0) > where.size) continue;
  for (const file of where) dead.push(`  ${file}: ${name}`);
}
dead.sort();

console.log(
  `Checked ${String(homes.size)} exported names from ${String(declaringFiles.length)} files.`,
);

if (dead.length > 0) {
  console.error('\nExported and named nowhere else in the repository:\n');
  console.error(dead.join('\n'));
  console.error(
    '\nMost packages publish themselves through an `index.ts` barrel, and most of those use ' +
      '`export *`. fallow reads a module behind a star as published surface, so it never ' +
      'reports anything there as dead. This check is what covers that gap.\n\n' +
      'Delete the symbol. If it is public surface waiting on a caller, name it in the package ' +
      'README, which is where this repository declares what a package offers.',
  );
  process.exitCode = 1;
}
