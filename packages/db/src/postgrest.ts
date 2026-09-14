import type { PostgrestError } from '@supabase/supabase-js';

// `db.<ref>.supabase.co` resolves to IPv6 only, so callers reach the database over PostgREST.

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

export interface LooseTable {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
}

export interface LooseFunction {
  Args: Record<string, unknown>;
  Returns: unknown;
}

export interface LooseDatabase {
  public: {
    Tables: Record<string, LooseTable>;
    Views: Record<string, LooseTable>;
    Functions: Record<string, LooseFunction>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type ColumnValues<TRow> = { readonly [Key in keyof TRow]: TRow[Key] };
