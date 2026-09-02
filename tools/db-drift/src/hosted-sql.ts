import { readFile } from 'node:fs/promises';
import path from 'node:path';

import postgres from 'postgres';

import type { DriftTarget } from './target.js';

/**
 * Where the Supabase CLI writes the address it resolved when it linked a directory.
 *
 * Reading a file the CLI writes for itself is not free of risk, and it is still
 * the better of the two options. The project's own database host resolves to
 * IPv6 only and this machine has no IPv6 route, so the connection that works is
 * the pooler's, and the pooler's address carries a region. Building that address
 * here would mean guessing the region, which is precisely what
 * `supabase-cli.ts` links a directory to avoid. So the link stays the one thing
 * that resolves a connection, and this reads what it resolved.
 *
 * A run that cannot find or read it says so and carries on with the ledger
 * check, rather than failing: an unreadable file means less is known, not that
 * the project is wrong.
 */
const POOLER_URL_FILE = ['supabase', '.temp', 'pooler-url'];

/**
 * How long one question to a hosted project may take, in milliseconds.
 *
 * Every question this asks is one read of the system catalogues over the
 * connection pooler, and the slowest of the thirteen there were then measured
 * well under a second against `eqexvbkgkutxjahrywve` on 22 August 2026. The
 * view rights question added on 1 September 2026 is not in that reading and has
 * not been timed against a hosted project. Bounded far above
 * that so a slow link still answers, and bounded at all so a command run by hand
 * can never sit there with nothing on the display.
 */
const QUESTION_TIMEOUT_MS = 60_000;

/**
 * How long opening the connection may take, in seconds.
 *
 * The driver states this one in seconds where Postgres states a statement
 * timeout in milliseconds, which is why there are two figures for one bound
 * rather than one. The same reasoning is behind both.
 */
const CONNECT_TIMEOUT_SECONDS = 60;

/**
 * How long the driver keeps an idle connection before closing it, in seconds.
 *
 * The whole of one project's schema is read in a single burst and then the
 * connection is finished with, so this only decides how long a run lingers if
 * something throws before it is closed.
 */
const IDLE_TIMEOUT_SECONDS = 5;

/** How many connections one project is asked over. One, because the questions are asked in order. */
const ONE_CONNECTION = 1;

/**
 * Reads the address the CLI resolved for a linked project.
 *
 * @param workdir - A directory `withLinkedProject` has linked.
 * @returns The connection string, with no password in it.
 * @throws {Error} When the CLI wrote no address there.
 */
export async function readPoolerUrl(workdir: string): Promise<string> {
  const file = path.join(workdir, ...POOLER_URL_FILE);
  try {
    const url = (await readFile(file, 'utf8')).trim();
    if (url !== '') return url;
    throw new Error('it is empty');
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `The Supabase CLI linked the project and wrote no connection address to ${POOLER_URL_FILE.join('/')}: ${reason}. Without it nothing here can ask the project what its schema holds, so only the migration ledger can be checked.`,
    );
  }
}

/** Runs one statement against a hosted project and hands back its rows. */
export type AskHosted = (sql: string) => Promise<readonly unknown[]>;

/**
 * Opens a connection to a linked project, runs some questions, and closes it.
 *
 * The connection is the one the Supabase CLI already resolved for this same
 * project a moment earlier, reached with the same password, so it carries the
 * trust `pnpm db:migrate` already carries and no more. `ssl: 'require'` is
 * encryption without verification, because the pooler presents a certificate
 * signed by Supabase's own authority and nothing in this repository holds that
 * authority's certificate to check it against; the Supabase CLI's own connection
 * to the same host does the same thing.
 *
 * @param workdir - A directory `withLinkedProject` has linked.
 * @param target - The project it is linked to, for the password.
 * @param use - The questions to ask, given something that answers them.
 * @returns Whatever the questions came to.
 * @throws {Error} When the address cannot be read, or the project refuses.
 */
export async function withHostedSql<T>(
  workdir: string,
  target: DriftTarget,
  use: (ask: AskHosted) => Promise<T>,
): Promise<T> {
  const sql = postgres(await readPoolerUrl(workdir), {
    password: target.databasePassword,
    ssl: 'require',
    max: ONE_CONNECTION,
    idle_timeout: IDLE_TIMEOUT_SECONDS,
    connect_timeout: CONNECT_TIMEOUT_SECONDS,
    connection: {
      // Nothing here writes, and this is the one line that says so to the server
      // rather than only to a reader. A statement that tried would be refused by
      // the database instead of by a convention.
      default_transaction_read_only: true,
      statement_timeout: QUESTION_TIMEOUT_MS,
    },
  });
  try {
    // `unsafe` is this driver's name for "run the statement I am handing you".
    // Every statement that reaches it is a module constant in
    // `@trellis/db`'s schema questions, with nothing interpolated into it.
    return await use(async (statement) => sql.unsafe(statement));
  } finally {
    await sql.end();
  }
}
