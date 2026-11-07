import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';
import { migrationsInVersionOrder } from '@trellis/codegen';

import { functionIndex, readFunctions, type MigrationFile } from './functions.js';

const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: sql-functions <generate|check>',
  agrees: () => 'supabase/FUNCTIONS.md matches the migrations it is built from.',
  stale: 'supabase/FUNCTIONS.md no longer matches the migrations it is built from:',
  regenerate: 'pnpm generate',
};

async function readMigrations(): Promise<readonly MigrationFile[]> {
  const migrations = await migrationsInVersionOrder();
  return migrations.map(({ file, sql }) => ({ name: file, text: sql }));
}

export async function run(argv: readonly string[]): Promise<number> {
  const entries = readFunctions(await readMigrations());
  return runArtefactCommand(argv, COMMAND, () =>
    Promise.resolve({
      artefacts: [functionIndex(entries)],
      summary: `${String(entries.length)} SQL functions.`,
    }),
  );
}
