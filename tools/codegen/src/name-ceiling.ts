import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { MIGRATIONS_DIR } from '@trellis/config';

const DECLARATION = /ADD CONSTRAINT (\w+)\s+CHECK \(char_length\(\w+\) <= (\d+)\)/g;

const LEADING_DIGITS = /^\d*/;

function version(file: string): string {
  return LEADING_DIGITS.exec(file)?.[0] ?? '';
}

export interface DeclaredNameCeiling {
  readonly migration: string;
  readonly constraint: string;
  readonly chars: number;
}

export async function declaredNameCeilings(): Promise<readonly DeclaredNameCeiling[]> {
  const migrations = (await readdir(MIGRATIONS_DIR))
    .filter((name) => name.endsWith('.sql'))
    .sort((a, b) => (version(a) < version(b) ? -1 : version(a) > version(b) ? 1 : 0));
  const declared: DeclaredNameCeiling[] = [];
  for (const migration of migrations) {
    const sql = await readFile(path.join(MIGRATIONS_DIR, migration), 'utf8');
    for (const [, constraint, chars] of sql.matchAll(DECLARATION)) {
      declared.push({ migration, constraint: String(constraint), chars: Number(chars) });
    }
  }
  return declared;
}
