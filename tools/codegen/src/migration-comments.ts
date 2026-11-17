import { isUncommentedMigrationFile } from '@trellis/config';

import type { ReadMigration } from './migrations.js';

const GENERATED_SUFFIX = '_enum_catchup.sql';

const COMMENT_LINE = /^\s*--/;

const FIRST_LINE_NUMBER = 1;

function commentLineNumbers(sql: string): readonly number[] {
  return sql
    .split('\n')
    .flatMap((line, index) => (COMMENT_LINE.test(line) ? [index + FIRST_LINE_NUMBER] : []));
}

export function commentProblems(migrations: readonly ReadMigration[]): readonly string[] {
  return migrations
    .filter(({ file }) => isUncommentedMigrationFile(file) && !file.endsWith(GENERATED_SUFFIX))
    .flatMap(({ file, sql }) =>
      commentLineNumbers(sql).map(
        (line) => `supabase/migrations/${file}:${String(line)} is a comment line`,
      ),
    );
}
