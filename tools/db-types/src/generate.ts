import { execFile } from 'node:child_process';
import process from 'node:process';
import { promisify } from 'node:util';

import { PROJECT_REF_PATTERN, readRepositoryEnvFile } from '@trellis/config';

const PROJECT_REF_NAME = 'SUPABASE_PROJECT_REF';

const SCHEMA = 'public';

const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;

const run = promisify(execFile);

function projectRef(): string {
  const ref = { ...readRepositoryEnvFile(), ...process.env }[PROJECT_REF_NAME];
  if (ref === undefined || !PROJECT_REF_PATTERN.test(ref)) {
    throw new Error(
      `${PROJECT_REF_NAME} must be a Supabase project reference, which is twenty lower-case letters. Fill it in at the repository root, in .env.`,
    );
  }
  return ref;
}

export async function generateDatabaseTypes(): Promise<string> {
  const { stdout } = await run(
    'supabase',
    ['gen', 'types', 'typescript', '--project-id', projectRef(), '--schema', SCHEMA],
    { maxBuffer: MAX_OUTPUT_BYTES },
  );
  return stdout;
}
