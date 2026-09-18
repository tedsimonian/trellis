import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { MIGRATIONS_DIR } from '@trellis/config';

const DECLARATION = /FUNCTION trellis_approaching_window\(\)[\s\S]*?SELECT interval '(\d+) hours'/;

export interface DeclaredApproachingWindow {
  readonly migration: string;
  readonly hours: number;
}

export async function declaredApproachingWindow(): Promise<DeclaredApproachingWindow | null> {
  const migrations = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith('.sql')).sort();
  let declared: DeclaredApproachingWindow | null = null;
  for (const migration of migrations) {
    const sql = await readFile(path.join(MIGRATIONS_DIR, migration), 'utf8');
    const match = DECLARATION.exec(sql);
    if (match !== null) declared = { migration, hours: Number(match[1]) };
  }
  return declared;
}
