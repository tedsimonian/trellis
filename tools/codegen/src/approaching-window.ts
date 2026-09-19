import type { ReadMigration } from './migrations.js';

const DECLARATION = /FUNCTION trellis_approaching_window\(\)[\s\S]*?SELECT interval '(\d+) hours'/;

export interface DeclaredApproachingWindow {
  readonly migration: string;
  readonly hours: number;
}

export function declaredApproachingWindow(
  migrations: readonly ReadMigration[],
): DeclaredApproachingWindow | null {
  let declared: DeclaredApproachingWindow | null = null;
  for (const { file, sql } of migrations) {
    const match = DECLARATION.exec(sql);
    if (match !== null) declared = { migration: file, hours: Number(match[1]) };
  }
  return declared;
}
