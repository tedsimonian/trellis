import type { ReadMigration } from './migrations.js';

const DECLARATION = /FUNCTION trellis_name_ceiling\(\)[\s\S]*?SELECT (\d+)/;

export interface DeclaredNameCeiling {
  readonly migration: string;
  readonly chars: number;
}

export function declaredNameCeiling(
  migrations: readonly ReadMigration[],
): DeclaredNameCeiling | null {
  let declared: DeclaredNameCeiling | null = null;
  for (const { file, sql } of migrations) {
    const match = DECLARATION.exec(sql);
    if (match !== null) declared = { migration: file, chars: Number(match[1]) };
  }
  return declared;
}
