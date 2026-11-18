import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { resolveProjectRef } from '@trellis/config';

const SCHEMA = 'public';

const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;

const run = promisify(execFile);

export async function generateDatabaseTypes(): Promise<string> {
  const { stdout } = await run(
    'supabase',
    ['gen', 'types', 'typescript', '--project-id', resolveProjectRef(), '--schema', SCHEMA],
    { maxBuffer: MAX_OUTPUT_BYTES },
  );
  return stdout;
}
