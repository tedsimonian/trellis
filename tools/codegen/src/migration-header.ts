import { isNewMigrationFile } from '@trellis/config';

import type { ReadMigration } from './migrations.js';

const MAX_COMMENT_BLOCK_LINES = 3;

const GENERATED_SUFFIX = '_enum_catchup.sql';

const COMMENT_LINE = /^\s*--/;

const DECISION_LINE = /^-- decisions\/\d{4}$/;

function longestCommentRun(lines: readonly string[]): number {
  let longest = 0;
  let run = 0;
  for (const line of lines) {
    run = COMMENT_LINE.test(line) ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

function isSummaryLine(line = ''): boolean {
  return COMMENT_LINE.test(line) && !DECISION_LINE.test(line);
}

function headerLineCount(lines: readonly string[]): number {
  if (!isSummaryLine(lines[0])) return 0;
  return DECISION_LINE.test(lines[1] ?? '') ? 2 : 1;
}

function longestBlockProblem(lines: readonly string[]): readonly string[] {
  const longest = longestCommentRun(lines);
  if (longest <= MAX_COMMENT_BLOCK_LINES) return [];
  return [
    `holds a comment block of ${String(longest)} lines, over ${String(MAX_COMMENT_BLOCK_LINES)}`,
  ];
}

function problemsIn(sql: string): readonly string[] {
  const lines = sql.split('\n');
  const header = headerLineCount(lines);
  if (header === 0)
    return ['opens with something other than one comment line saying what it changes'];
  const rest = lines.slice(header);
  const overlong = COMMENT_LINE.test(rest[0] ?? '')
    ? ['has a header longer than one line and an optional "-- decisions/NNNN" line']
    : [];
  return [...overlong, ...longestBlockProblem(rest)];
}

export function headerProblems(migrations: readonly ReadMigration[]): readonly string[] {
  return migrations
    .filter(({ file }) => isNewMigrationFile(file) && !file.endsWith(GENERATED_SUFFIX))
    .flatMap(({ file, sql }) =>
      problemsIn(sql).map((problem) => `supabase/migrations/${file} ${problem}`),
    );
}
