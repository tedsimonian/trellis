import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { DORMANT_MODEL_LAYER } from './dormant-model-layer.js';

const DECLARATION =
  /^export\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:const|let|var|function|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm;

const WORD = /[A-Za-z_$][\w$]*/g;

const READABLE = /\.(ts|tsx|js|jsx|mjs|cjs|json|md|sql|ya?ml|html|txt)$/;

const DECLARING = /^(apps|packages|tools)\/[^/]+\/src\//;

const ALLOWANCE_FILE = 'tools/dead-exports/src/dormant-model-layer.ts';

const COMPLEXITY_BASELINE_FILE = 'tools/audit/complexity-baseline.json';

const LINT_SUPPRESSIONS_FILE = 'eslint-suppressions.json';

const NOT_A_USE: ReadonlySet<string> = new Set([
  ALLOWANCE_FILE,
  COMPLEXITY_BASELINE_FILE,
  LINT_SUPPRESSIONS_FILE,
]);

const README_FILE = /(^|\/)README\.md$/;

const RE_EXPORT_LIST = /^export\s+(?:type\s+)?\{[^}]*\}(?:\s*from\s*['"][^'"]+['"])?\s*;?/gm;

function withoutReExports(file: string, text: string): string {
  return /\.tsx?$/.test(file) ? text.replace(RE_EXPORT_LIST, '') : text;
}

const SUCCESS = 0;
const FAILURE = 1;

function readOrSkip(root: string, file: string): string | null {
  try {
    return readFileSync(path.join(root, file), 'utf8');
  } catch {
    return null;
  }
}

function trackedFilesIn(root: string): readonly string[] {
  return execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
}

function isDeclaring(file: string): boolean {
  return DECLARING.test(file) && /\.tsx?$/.test(file) && !file.includes('/generated/');
}

function exportedNames(text: string): readonly string[] {
  return [...text.matchAll(DECLARATION)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  );
}

function addHomes(homes: Map<string, Set<string>>, file: string, text: string): void {
  for (const name of exportedNames(text)) {
    const where = homes.get(name) ?? new Set<string>();
    where.add(file);
    homes.set(name, where);
  }
}

function homesOf(root: string, declaringFiles: readonly string[]): Map<string, Set<string>> {
  const homes = new Map<string, Set<string>>();
  for (const file of declaringFiles) {
    const text = readOrSkip(root, file);
    if (text !== null) addHomes(homes, file, text);
  }
  return homes;
}

function isReadAsUse(file: string): boolean {
  return READABLE.test(file) && !README_FILE.test(file) && !NOT_A_USE.has(file);
}

interface Usage {
  readonly atHome: Map<string, number>;
  readonly namedElsewhere: Set<string>;
}

function recordWord(usage: Usage, word: string, file: string, where: ReadonlySet<string>): void {
  if (where.has(file)) usage.atHome.set(word, (usage.atHome.get(word) ?? 0) + 1);
  else usage.namedElsewhere.add(word);
}

function recordUse(
  usage: Usage,
  homes: ReadonlyMap<string, ReadonlySet<string>>,
  file: string,
  text: string,
): void {
  for (const word of withoutReExports(file, text).match(WORD) ?? []) {
    const where = homes.get(word);
    if (where !== undefined) recordWord(usage, word, file, where);
  }
}

function usageOf(
  root: string,
  trackedFiles: readonly string[],
  homes: ReadonlyMap<string, ReadonlySet<string>>,
): Usage {
  const usage: Usage = { atHome: new Map(), namedElsewhere: new Set() };
  for (const file of trackedFiles.filter(isReadAsUse)) {
    const text = readOrSkip(root, file);
    if (text !== null) recordUse(usage, homes, file, text);
  }
  return usage;
}

function isUnused(name: string, where: ReadonlySet<string>, usage: Usage): boolean {
  return !usage.namedElsewhere.has(name) && (usage.atHome.get(name) ?? 0) <= where.size;
}

interface Findings {
  readonly dead: readonly string[];
  readonly spared: ReadonlySet<string>;
}

function findingsOf(homes: ReadonlyMap<string, ReadonlySet<string>>, usage: Usage): Findings {
  const dead: string[] = [];
  const spared = new Set<string>();
  const unused = [...homes].filter(([name, where]) => isUnused(name, where, usage));
  for (const [name, where] of unused) {
    for (const file of where) {
      const entry = `${file}: ${name}`;
      if (DORMANT_MODEL_LAYER.has(entry)) spared.add(entry);
      else dead.push(`  ${entry}`);
    }
  }
  return { dead: dead.sort(), spared };
}

function reportStaleAllowances(spared: ReadonlySet<string>): number {
  const stale = [...DORMANT_MODEL_LAYER].filter((entry) => !spared.has(entry));
  if (stale.length === 0) return SUCCESS;
  console.error(
    `\nAllowed in DORMANT_MODEL_LAYER but no longer exported unused, remove the entry:\n\n${stale.map((entry) => `  ${entry}`).join('\n')}`,
  );
  return FAILURE;
}

function reportDead(dead: readonly string[]): number {
  if (dead.length === 0) return SUCCESS;
  console.error('\nExported and named nowhere else in the repository:\n');
  console.error(dead.join('\n'));
  console.error(
    '\nfallow reads a module behind an `export *` as published surface, so it never ' +
      'reports anything there as dead. This check is what covers that gap.\n\n' +
      'A barrel re-export list and a README mention do not count as use. Delete the symbol.',
  );
  return FAILURE;
}

export function run(): Promise<number> {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const trackedFiles = trackedFilesIn(root);
  const declaringFiles = trackedFiles.filter(isDeclaring);

  if (declaringFiles.length === 0) {
    console.error(
      'No files to check. Nothing under apps/*/src, packages/*/src or tools/*/src is tracked, which means ' +
        'this check would pass without looking at anything.',
    );
    return Promise.resolve(FAILURE);
  }

  const homes = homesOf(root, declaringFiles);
  const { dead, spared } = findingsOf(homes, usageOf(root, trackedFiles, homes));
  const stale = reportStaleAllowances(spared);

  console.log(
    `Checked ${String(homes.size)} exported names from ${String(declaringFiles.length)} files.`,
  );

  return Promise.resolve(Math.max(stale, reportDead(dead)));
}
