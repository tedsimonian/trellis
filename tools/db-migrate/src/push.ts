import { cp } from 'node:fs/promises';
import path from 'node:path';

import { MIGRATIONS_DIR } from '@trellis/config';
import { callSupabase, redact, type DriftTarget } from '@trellis/db-drift';

/**
 * How long applying migrations may take, in milliseconds.
 *
 * Not the round-trip bound the reading calls use. This one runs every statement
 * in every unapplied migration against a hosted project over the connection
 * pooler, and the first run against an empty project runs all of them: twenty
 * files took about half a minute against `rlxoujuugtjgepoxuqoh` on 19 August
 * 2026. Ten minutes is far above that and still bounded, so a connection that
 * stalls ends as a failure rather than as a command nobody can tell is stuck.
 */
const PUSH_TIMEOUT_MS = 600_000;

/** The exit status a process returns on success. */
const SUCCESS_STATUS = 0;

/**
 * Where the Supabase CLI looks for migrations, relative to its working directory.
 *
 * Its own layout rather than this repository's choice, which is why it is
 * spelled out here: the repository keeps its migrations at `supabase/migrations`
 * because that is what the CLI reads.
 */
const CLI_MIGRATIONS_PATH = ['supabase', 'migrations'];

/**
 * Copies the repository's migrations into a throwaway linked directory.
 *
 * The directory `withLinkedProject` makes holds nothing but the link, and the
 * CLI applies whatever it finds under its own working directory, so the files
 * have to be put there. Copied rather than linked to, so what is applied is a
 * snapshot taken at one instant and nothing outside can change it half way
 * through a push.
 *
 * @param workdir - The linked directory.
 * @throws {Error} When the migrations directory cannot be read or written.
 */
export async function stageMigrations(workdir: string): Promise<void> {
  await cp(MIGRATIONS_DIR, path.join(workdir, ...CLI_MIGRATIONS_PATH), { recursive: true });
}

/**
 * Applies every migration the project has not applied, in version order.
 *
 * `supabase db push` is the whole of it. The order is the CLI's, and it is the
 * version each filename opens with rather than the filename itself; the two
 * disagree once a version has five digits, because `_` is above every digit in
 * the character set, and `byMigrationOrder` in `packages/db/src/migrations.ts`
 * is what keeps this repository's own readers with the CLI. Nothing here chooses
 * which ones to send, because the project's own
 * `supabase_migrations.schema_migrations` is what the CLI compares against and
 * a second opinion about that would be a second chance to be wrong.
 *
 * The CLI writes its progress to standard error and its summary to standard
 * output. The progress is what a person watching wants, so it is returned to be
 * printed; the summary is not read, because the run proves itself afterwards by
 * asking the project what it now holds.
 *
 * @param workdir - The linked directory, with the migrations staged in it.
 * @param target - The project being written to.
 * @returns Whatever the CLI wrote about its progress, stripped of the password.
 * @throws {Error} When the CLI refuses or any migration fails. The message
 *   still carries the password at this depth; `withLinkedProject` takes it out.
 */
export function pushMigrations(workdir: string, target: DriftTarget): string {
  const result = callSupabase(
    ['db', 'push', '--linked', '--workdir', workdir, '--output-format', 'json'],
    target.databasePassword,
    PUSH_TIMEOUT_MS,
  );
  if (result.status !== SUCCESS_STATUS) {
    throw new Error(
      `supabase db push failed against ${target.projectRef}.\n${result.stderr}${result.stdout}`.trim(),
    );
  }
  return redact(result.stderr.trim(), target.databasePassword);
}
