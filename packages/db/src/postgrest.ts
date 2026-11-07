import type { Json } from './database.js';
import type { PostgrestError } from '@supabase/supabase-js';

// `db.<ref>.supabase.co` resolves to IPv6 only, so callers reach the database over PostgREST.
// https://supabase.com/docs/guides/database/connecting-to-postgres

const MAX_ATTEMPTS = 3;

const RETRY_DELAY_MS = 500;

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

// PostgREST always fills in a SQLSTATE, so an empty code means the request never reached Postgres.
function isRetryable(response: Responded): boolean {
  return response.error !== null && response.error.code === '';
}

async function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// A Supabase query builder runs when it is awaited, so retrying means building the request again.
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

// A domain record is JSON by construction, but an interface has no index signature, so TypeScript will not call it `Json`.
export function asJson(value: object): Json {
  return value as Json;
}

export type ColumnValues<TRow> = { readonly [Key in keyof TRow]: TRow[Key] };
