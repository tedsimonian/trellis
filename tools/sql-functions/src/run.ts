import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';
import { REPO_ROOT } from '@trellis/config';

import { functionIndex, isMigrationFile, readFunctions, type MigrationFile } from './functions.js';

const MIGRATIONS_PATH = 'supabase/migrations';

const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: sql-functions <generate|check>',
  agrees: () => 'supabase/FUNCTIONS.md matches the migrations it is built from.',
  stale: 'supabase/FUNCTIONS.md no longer matches the migrations it is built from:',
  regenerate: 'pnpm generate',
};

async function readMigrations(): Promise<readonly MigrationFile[]> {
  const directory = path.join(REPO_ROOT, MIGRATIONS_PATH);
  const names = (await readdir(directory)).filter(isMigrationFile).sort();
  return Promise.all(
    names.map(async (name) => ({ name, text: await readFile(path.join(directory, name), 'utf8') })),
  );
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
