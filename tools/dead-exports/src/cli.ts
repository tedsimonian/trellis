import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { DORMANT_MODEL_LAYER } from './dormant-model-layer.js';

const DECLARATION =
  /^export\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:const|let|var|function|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm;

const WORD = /[A-Za-z_$][\w$]*/g;

const READABLE = /\.(ts|tsx|js|jsx|mjs|cjs|json|md|sql|ya?ml|html|txt)$/;

const DECLARING = /^(apps|packages|tools)\/[^/]+\/src\//;

const ALLOWANCE_FILE = 'tools/dead-exports/src/dormant-model-layer.ts';

const COMPLEXITY_BASELINE_FILE = 'tools/audit/complexity-baseline.json';

const NOT_A_USE: ReadonlySet<string> = new Set([ALLOWANCE_FILE, COMPLEXITY_BASELINE_FILE]);

const README_FILE = /(^|\/)README\.md$/;

const RE_EXPORT_LIST = /^export\s+(?:type\s+)?\{[^}]*\}(?:\s*from\s*['"][^'"]+['"])?\s*;?/gm;

function withoutReExports(file: string, text: string): string {
  return /\.tsx?$/.test(file) ? text.replace(RE_EXPORT_LIST, '') : text;
}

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
  if (!READABLE.test(file) || README_FILE.test(file) || NOT_A_USE.has(file)) continue;
  const text = readOrSkip(file);
  if (text === null) continue;
  for (const word of withoutReExports(file, text).match(WORD) ?? []) {
    const where = homes.get(word);
    if (where === undefined) continue;
    if (where.has(file)) atHome.set(word, (atHome.get(word) ?? 0) + 1);
    else namedElsewhere.add(word);
  }
}

const dead: string[] = [];
const spared = new Set<string>();
for (const [name, where] of homes) {
  if (namedElsewhere.has(name)) continue;
  if ((atHome.get(name) ?? 0) > where.size) continue;
  for (const file of where) {
    const entry = `${file}: ${name}`;
    if (DORMANT_MODEL_LAYER.has(entry)) {
      spared.add(entry);
      continue;
    }
    dead.push(`  ${entry}`);
  }
}
dead.sort();

const staleAllowances = [...DORMANT_MODEL_LAYER].filter((entry) => !spared.has(entry));
if (staleAllowances.length > 0) {
  console.error(
    `\nAllowed in DORMANT_MODEL_LAYER but no longer exported unused, remove the entry:\n\n${staleAllowances.map((entry) => `  ${entry}`).join('\n')}`,
  );
  process.exitCode = 1;
}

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
      'A barrel re-export list and a README mention do not count as use. Delete the symbol.',
  );
  process.exitCode = 1;
}
