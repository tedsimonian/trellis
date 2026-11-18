import type { Json } from './database.js';
import type { PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';

const MAX_ATTEMPTS = 3;

const RETRY_DELAY_MS = 500;

const POSTGREST_MAX_ROWS = 1000;

export interface Responded {
  readonly error: PostgrestError | null;
}

export function raise(table: string, error: PostgrestError): never {
  const said = [error.message, error.details, error.hint, error.code].filter(
    (part) => typeof part === 'string' && part !== '',
  );
  const detail = said.length === 0 ? 'the request failed with no message' : said.join(' | ');
  throw new Error(`${table}: ${detail}`);
}

/**
 * Retries only a request that never reached Postgres, which is the one failure PostgREST leaves
 * without an error code.
 */
function isRetryable(response: Responded): boolean {
  return response.error !== null && response.error.code === '';
}

async function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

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
 * Reads every row a paged request returns. A page shorter than `POSTGREST_MAX_ROWS` ends the read,
 * so that size must not exceed the project's PostgREST max-rows setting.
 *
 * @param requestPage - builds the request for the rows `from` to `to`, both ends inclusive.
 */
export async function readAllPages<TRow>(
  table: string,
  requestPage: (from: number, to: number) => PromiseLike<Responded & { readonly data: unknown }>,
  rowSchema: z.ZodType<TRow>,
): Promise<TRow[]> {
  const rows: TRow[] = [];
  for (let from = 0; ; from += POSTGREST_MAX_ROWS) {
    const { data } = await send(table, () => requestPage(from, from + POSTGREST_MAX_ROWS - 1));
    const page = z.array(rowSchema).parse(data);
    rows.push(...page);
    if (page.length < POSTGREST_MAX_ROWS) return rows;
  }
}

export function asJson(value: object): Json {
  return value as Json;
}

export type ColumnValues<TRow> = { readonly [Key in keyof TRow]: TRow[Key] };
