import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

import { z } from 'zod';

import type { DriftTarget } from './target.js';

/** The command this reaches for, which is installed on the machine rather than in the workspace. */
const SUPABASE = 'supabase';

/**
 * How long a Supabase call may take, in milliseconds.
 *
 * A link and a migration list are each one round trip to Supabase and one to
 * the connection pooler, and the network part of that still measures under a
 * second: `curl https://api.supabase.com/v1/projects` answered in 1.0 s on
 * 13 September 2026. The call around it does not. `supabase projects list`,
 * which asks that one endpoint and nothing else, took 47.4 s of wall clock and
 * 24.5 s of user CPU in the same minute, so what this bound has to cover is the
 * CLI's own work on a four-core machine several agents are already using, and
 * not a round trip at all.
 *
 * **The bound was 60 s and that is what it cost on 13 September 2026.** The
 * reading calls died on `spawnSync supabase ETIMEDOUT`, so `pnpm db:migrate`
 * could not reach the one database while the phone was being shown
 * "I cannot open your garden just now" for six missing migrations, and the one
 * command this repository records as how a hosted project gets its schema was
 * the thing standing in the way of applying them. Five minutes is above the
 * measurement with room for a machine busier still, and it is bounded, so a
 * connection that stalls ends as a failure rather than as a command nobody can
 * tell is stuck.
 *
 * A call that applies migrations is a different length of thing and states its
 * own, which is why this is a default rather than the only value.
 */
const CALL_TIMEOUT_MS = 300_000;

/** The exit status a process returns on success. */
const SUCCESS_STATUS = 0;

/**
 * What the CLI prints when it worked.
 *
 * `remote` is the version the project has applied, and it is empty on a row
 * that exists only in a local migrations directory. The throwaway directory
 * below holds no migrations at all, so every row here carries a remote version,
 * and the filter is there because an empty string means "not applied" and must
 * never be counted as one.
 */
const listedSchema = z.object({
  migrations: z.array(z.object({ remote: z.string() })),
});

/** What the CLI prints when it failed. It reports this on standard output, not on standard error. */
const refusedSchema = z.object({
  _tag: z.literal('Error'),
  error: z.object({
    message: z.string(),
    suggestion: z.string().nullish(),
  }),
});

/**
 * Takes a secret back out of text that is about to be printed.
 *
 * Nothing observed so far quotes the password back, and this is here so that
 * whether anything ever does is not the difference between a safe command and
 * one that prints a database password into a terminal and a scrollback buffer.
 *
 * @param text - The text about to be surfaced.
 * @param secret - The value that must not appear in it.
 * @returns The text with every occurrence of the secret replaced.
 */
export function redact(text: string, secret: string): string {
  return secret === '' ? text : text.split(secret).join('<redacted>');
}

/**
 * Reads the CLI's output as JSON, saying so plainly when it is not.
 *
 * The CLI writes its progress to standard error and its answer to standard
 * output, so anything here that will not parse is a failure that never reached
 * either shape below, such as a call that was killed before it printed.
 *
 * @param stdout - Everything the CLI wrote to standard output.
 * @returns The parsed value.
 * @throws {Error} When it is not JSON.
 */
function readJson(stdout: string): unknown {
  try {
    return JSON.parse(stdout);
  } catch {
    throw new Error(
      `The Supabase CLI printed nothing this command could read:\n${stdout.trim()}`.trim(),
    );
  }
}

/**
 * Reads the CLI's answer, whichever of its two shapes it took.
 *
 * A refusal and an empty project are not the same thing and this is the one
 * place that distinction is made. A project with no migrations applied answers
 * with an empty list, which is a real and important answer; a project that
 * could not be reached answers with an error, and reading that as an empty list
 * would report the most alarming possible drift for what is really a wrong
 * password or a dropped connection.
 *
 * @param stdout - Everything the CLI wrote to standard output.
 * @returns The versions the project has applied, in the order it listed them.
 * @throws {Error} When the CLI refused, or wrote something unrecognisable.
 */
export function parseMigrationList(stdout: string): readonly string[] {
  const json = readJson(stdout);
  const refused = refusedSchema.safeParse(json);
  if (refused.success) {
    const { message } = refused.data.error;
    // The CLI omits the suggestion on some failures and sends null on others,
    // so one nullish coalesce covers both and the join reads the same either way.
    const suggestion = refused.data.error.suggestion ?? '';
    throw new Error(suggestion === '' ? message : `${message}\n${suggestion}`);
  }
  const listed = listedSchema.safeParse(json);
  if (!listed.success) {
    throw new Error(`The Supabase CLI answered in a shape this command does not know:\n${stdout}`);
  }
  return listed.data.migrations.map((row) => row.remote).filter((version) => version !== '');
}

/** One finished Supabase CLI call. */
export interface CallResult {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
}

/**
 * Runs one Supabase CLI call with the password in its environment.
 *
 * The password goes in the environment rather than in `--password`, because an
 * argument vector is readable from the process table by anything running as
 * this user and an environment is not.
 *
 * @param args - The command line, after `supabase`.
 * @param databasePassword - The password the CLI reads under its own name.
 * @param timeoutMs - How long the call may take. Defaults to the round-trip
 *   bound above, which is right for everything that only asks a question.
 * @returns What the call exited with and wrote.
 * @throws {Error} When the CLI is not installed, or did not finish.
 */
export function callSupabase(
  args: readonly string[],
  databasePassword: string,
  timeoutMs: number = CALL_TIMEOUT_MS,
): CallResult {
  const result = spawnSync(SUPABASE, [...args], {
    encoding: 'utf8',
    timeout: timeoutMs,
    env: { ...process.env, SUPABASE_DB_PASSWORD: databasePassword },
  });
  if (result.error !== undefined) {
    // `spawnSync` reports a missing binary and a timeout the same way, through
    // this one field, so the message is what tells them apart.
    const missing = result.error.message.includes('ENOENT');
    throw new Error(
      missing
        ? 'The Supabase CLI is not installed, so nothing here can reach a hosted project. See https://supabase.com/docs/guides/local-development.'
        : redact(result.error.message, databasePassword),
    );
  }
  return { status: result.status ?? SUCCESS_STATUS, stdout: result.stdout, stderr: result.stderr };
}

/**
 * Points a throwaway directory at one hosted project.
 *
 * `supabase link` is what resolves the connection, and it has to be done rather
 * than assumed: the project's own database host resolves to IPv6 only and this
 * machine has no IPv6 route, so the connection that works is the pooler's, and
 * the pooler's address carries a region this command would otherwise have to
 * guess. Linking reads it from Supabase instead.
 *
 * It runs in a directory made for the call and deleted after it, never in the
 * repository. Linking inside `supabase/` would leave the repository marked as
 * linked to a project, and the next person to reach for `supabase db push`
 * would push at whichever one this command happened to look at last, which
 * read on 1 September 2026 is, under `development`, the database every
 * installed build reads.
 *
 * @param workdir - The throwaway directory.
 * @param target - The project to link it to.
 * @throws {Error} When the CLI refuses.
 */
function linkProject(workdir: string, target: DriftTarget): void {
  const result = callSupabase(
    [
      'link',
      '--project-ref',
      target.projectRef,
      '--workdir',
      workdir,
      '--yes',
      '--output-format',
      'json',
    ],
    target.databasePassword,
  );
  if (result.status !== SUCCESS_STATUS) {
    throw new Error(
      redact(
        `Could not reach Supabase project ${target.projectRef}.\n${result.stdout}${result.stderr}`.trim(),
        target.databasePassword,
      ),
    );
  }
}

/**
 * Asks the project a linked directory points at which migration versions it has applied.
 *
 * `supabase migration list` is the whole of the answer, and it is asked rather
 * than inferred: the project's own `supabase_migrations.schema_migrations` is
 * the only record of what was really run against it, and probing for a function
 * a migration declares tests one symptom of being behind rather than the fact.
 *
 * It takes a directory rather than linking one of its own, because every caller
 * asks something else of the same project in the same breath: `pnpm db:drift`
 * goes on to ask what the schema holds, and `pnpm db:migrate` asks this again
 * after it has pushed, so the second answer is proof about the same connection
 * rather than about a fresh one.
 *
 * @param workdir - A directory already linked to the project.
 * @param target - The project it is linked to.
 * @returns The versions it has applied.
 * @throws {Error} When the CLI refuses. The message still carries the password
 *   at this depth; `withLinkedProject` is what takes it back out.
 */
export function listAppliedVersions(workdir: string, target: DriftTarget): readonly string[] {
  return parseMigrationList(
    callSupabase(
      ['migration', 'list', '--linked', '--workdir', workdir, '--output-format', 'json'],
      target.databasePassword,
    ).stdout,
  );
}

/**
 * Runs work in a throwaway directory that is linked to one hosted project.
 *
 * Every call the Supabase CLI makes against a hosted project needs a linked
 * directory, and both of this repository's hosted-database commands want one
 * for the length of several calls rather than one: asking what a project has
 * applied, applying what it has not, and asking again to prove it, all against
 * a connection resolved once.
 *
 * @param target - The project to link to.
 * @param use - The work to do, given the linked directory.
 * @returns Whatever the work returned.
 * @throws {Error} When the project cannot be reached, or the work failed. The
 *   password is taken back out of the message either way.
 */
export async function withLinkedProject<T>(
  target: DriftTarget,
  use: (workdir: string) => Promise<T>,
): Promise<T> {
  const workdir = await mkdtemp(path.join(tmpdir(), 'trellis-hosted-db-'));
  try {
    linkProject(workdir, target);
    return await use(workdir);
  } catch (error) {
    // The one place a message from the CLI becomes a message from a command, so
    // it is the one place the password has to be taken back out again.
    throw new Error(
      redact(error instanceof Error ? error.message : String(error), target.databasePassword),
    );
  } finally {
    await rm(workdir, { recursive: true, force: true });
  }
}
