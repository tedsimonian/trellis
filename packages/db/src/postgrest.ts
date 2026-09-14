import type { PostgrestError } from '@supabase/supabase-js';

/**
 * The plumbing every PostgREST caller in this repository needs, and nothing else.
 *
 * Two callers reach the hosted database over PostgREST rather than over a
 * Postgres connection, because `db.<ref>.supabase.co` resolves to IPv6 only:
 * `tools/crop-publish` writes the crop catalogue and `apps/engine` runs the
 * task pipeline. Both hit the same two facts, and both had written the same
 * answer to them.
 *
 * Reached on its own subpath on purpose. `@trellis/db` exports `./garden` and
 * `./postgrest` and nothing at `.`, so a deployed function that only sends HTTP
 * requests imports this file rather than everything the package holds.
 */

/**
 * How many times one request is attempted before the caller gives up.
 *
 * Three, because a fault that survives two retries is not the kind a third
 * would clear, and because every write on either side of this is idempotent.
 */
const MAX_ATTEMPTS = 3;

/** How long to wait after the first failed attempt, in milliseconds. Multiplied by the attempt. */
const RETRY_DELAY_MS = 500;

/** Any response worth checking, which is every response that can carry an error. */
export interface Responded {
  readonly error: PostgrestError | null;
}

/**
 * Turns a failed request into an error naming the table it failed on.
 *
 * Every part Supabase filled in is printed, because a transport failure
 * sometimes carries only a code and reporting an empty message helps nobody.
 *
 * @param table - The table the request was against.
 * @param error - What Supabase reported.
 * @throws {Error} Always.
 */
export function raise(table: string, error: PostgrestError): never {
  const said = [error.message, error.details, error.hint, error.code].filter(
    (part) => typeof part === 'string' && part !== '',
  );
  const detail = said.length === 0 ? 'the request failed with no message' : said.join(' | ');
  throw new Error(`${table}: ${detail}`);
}

/**
 * Whether a failed response is worth trying again.
 *
 * A PostgREST error always carries a SQLSTATE, so an empty code means the
 * request never reached Postgres at all: a dropped connection, a gateway
 * timeout, or a body that was not JSON. Those clear on their own. A constraint
 * violation or a permission refusal never will, and retrying one only delays
 * the message that says what is wrong.
 *
 * @param response - The response to judge.
 * @returns True when another attempt could succeed.
 */
function isRetryable(response: Responded): boolean {
  return response.error !== null && response.error.code === '';
}

/**
 * Waits, so a retry does not land in the same moment as the failure.
 *
 * @param milliseconds - How long to wait.
 */
async function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/**
 * Sends one request, retrying a transport failure and raising anything else.
 *
 * The request is a function rather than a promise because a Supabase query
 * builder runs when it is awaited, so retrying means building it again.
 *
 * @param table - The table the request is against, named in any failure.
 * @param request - Builds and sends the request.
 * @returns The successful response.
 * @throws {Error} When the request fails and retrying will not help.
 */
export async function send<TResponse extends Responded>(
  table: string,
  request: () => PromiseLike<TResponse>,
): Promise<TResponse> {
  let response = await request();
  for (let attempt = 1; attempt < MAX_ATTEMPTS && isRetryable(response); attempt += 1) {
    await pause(RETRY_DELAY_MS * attempt);
    response = await request();
  }
  if (response.error !== null) raise(table, response.error);
  return response;
}

/**
 * One table, as loosely as the client will accept.
 *
 * There are no generated database types in this repository yet, and neither
 * caller waits for them: every response either one reads is parsed with Zod at
 * the boundary instead, which is a stronger check than a generated type because
 * it runs against the bytes the server actually sent. The client still needs a
 * schema to resolve `from(table)` against, so this is the widest one it accepts.
 */
export interface LooseTable {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
}

/**
 * A database function, as far as a Zod-at-the-boundary caller is concerned.
 *
 * Every write a client makes goes through a `SECURITY DEFINER` function rather
 * than through a grant, so a caller that cannot describe one cannot write at
 * all. The arguments are checked by the function itself, in SQL, which is the
 * only place the check can be trusted.
 */
export interface LooseFunction {
  Args: Record<string, unknown>;
  Returns: unknown;
}

/** The public schema, as far as a Zod-at-the-boundary caller is concerned. */
export interface LooseDatabase {
  public: {
    Tables: Record<string, LooseTable>;
    Views: Record<string, LooseTable>;
    Functions: Record<string, LooseFunction>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

/**
 * A row interface, widened into the shape the client's writes accept.
 *
 * TypeScript gives an implicit index signature to a mapped type and withholds
 * one from an interface, and the client's `insert` and `upsert` want a value
 * with one. Mapping a row through this is what lets the typed row shapes stay
 * interfaces, which is the repository's own convention, without a cast at the
 * call site.
 */
export type ColumnValues<TRow> = { readonly [Key in keyof TRow]: TRow[Key] };
