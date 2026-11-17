import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { formatArtefact } from '@trellis/artefacts';
import { REPO_ROOT } from '@trellis/config';
import { ESLint } from 'eslint';

import { haveSameSyntax } from './same-syntax.js';
import { stripReportedComments, type ReportedLocation } from './strip.js';

const RULE_ID = 'comments/only-function-jsdoc';

const USAGE = 'Usage: pnpm comments:strip <path> [path ...]';

const SUCCESS = 0;
const FAILURE = 1;
const USAGE_EXIT_CODE = 2;

interface ReportedFile {
  readonly relativePath: string;
  readonly comments: readonly ReportedLocation[];
}

interface Stripped {
  readonly kind: 'stripped';
  readonly relativePath: string;
  readonly comments: number;
}

interface Refused {
  readonly kind: 'refused';
  readonly relativePath: string;
  readonly reason: string;
}

type Outcome = Stripped | Refused;

const isStripped = (outcome: Outcome): outcome is Stripped => outcome.kind === 'stripped';

const isRefused = (outcome: Outcome): outcome is Refused => outcome.kind === 'refused';

async function reportedFiles(paths: readonly string[]): Promise<readonly ReportedFile[]> {
  const eslint = new ESLint({
    cwd: REPO_ROOT,
    warnIgnored: false,
    ruleFilter: ({ ruleId }) => ruleId === RULE_ID,
    overrideConfig: {
      languageOptions: { parserOptions: { program: null, project: false, projectService: false } },
      linterOptions: { reportUnusedDisableDirectives: 'off', reportUnusedInlineConfigs: 'off' },
    },
  });
  const results = await eslint.lintFiles([...paths]);
  return results
    .map((result) => ({
      relativePath: path.relative(REPO_ROOT, result.filePath),
      comments: result.messages.filter((message) => message.ruleId === RULE_ID),
    }))
    .filter((file) => file.comments.length > 0);
}

async function strippedText(file: ReportedFile, original: string): Promise<string> {
  const stripped = stripReportedComments(file.relativePath, original, file.comments);
  const formatted = await formatArtefact({ path: file.relativePath, contents: stripped });
  return formatted.contents;
}

async function stripFile(file: ReportedFile): Promise<Outcome> {
  const { relativePath } = file;
  const absolute = path.join(REPO_ROOT, relativePath);
  const original = await readFile(absolute, 'utf8');
  try {
    const stripped = await strippedText(file, original);
    if (!haveSameSyntax(relativePath, original, stripped)) {
      return { kind: 'refused', relativePath, reason: 'its syntax would change' };
    }
    await writeFile(absolute, stripped, 'utf8');
    return { kind: 'stripped', relativePath, comments: file.comments.length };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { kind: 'refused', relativePath, reason };
  }
}

async function stripAll(paths: readonly string[]): Promise<readonly Outcome[]> {
  const outcomes: Outcome[] = [];
  for (const file of await reportedFiles(paths)) outcomes.push(await stripFile(file));
  return outcomes;
}

function report(outcomes: readonly Outcome[]): void {
  const stripped = outcomes.filter(isStripped);
  const deleted = stripped.reduce((total, outcome) => total + outcome.comments, 0);
  console.log(`Deleted ${String(deleted)} comments from ${String(stripped.length)} files.`);
  for (const refused of outcomes.filter(isRefused)) {
    console.error(`Left ${refused.relativePath} as it was: ${refused.reason}.`);
  }
}

function pruneSuppressions(relativePaths: readonly string[]): number {
  const pruned = spawnSync('eslint', ['--prune-suppressions', ...relativePaths], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });
  if (pruned.error) console.error(`Could not run eslint: ${pruned.error.message}`);
  return pruned.status ?? FAILURE;
}

function exitCodeAfter(outcomes: readonly Outcome[]): number {
  const written = outcomes.filter(isStripped).map((outcome) => outcome.relativePath);
  if (written.length > 0 && pruneSuppressions(written) !== SUCCESS) return FAILURE;
  return outcomes.some(isRefused) ? FAILURE : SUCCESS;
}

export async function run(argv: readonly string[]): Promise<number> {
  const paths = argv.slice(2);
  if (paths.length === 0) {
    console.error(USAGE);
    return USAGE_EXIT_CODE;
  }
  const outcomes = await stripAll(paths);
  report(outcomes);
  return exitCodeAfter(outcomes);
}
