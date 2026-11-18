export interface ReadAnswer {
  readonly data: unknown;
  readonly error: { readonly message: string; readonly code?: string } | null;
  readonly status: number;
}

export interface AccountReply {
  readonly error: { readonly code?: string; readonly message?: string } | null;
  readonly status: number;
}

const REFUSED_AT_THE_DOOR = [401, 403];

const REACHED_THE_FUNCTION_FROM = 400;

const REACHED_THE_FUNCTION_BEFORE = 500;

/**
 * Tells whether PostgREST carried a call as far as the function. PostgREST itself answers 401 and
 * 403 for a session it turns away, and 503 and 504 when its schema cache or a pooled connection
 * fails; the rest of the 4xx range is the function refusing a value, or a function the schema
 * cache does not carry.
 */
function reachedTheFunction(status: number): boolean {
  if (REFUSED_AT_THE_DOOR.includes(status)) return false;
  return status >= REACHED_THE_FUNCTION_FROM && status < REACHED_THE_FUNCTION_BEFORE;
}

export function askingWasAnswered(reply: AccountReply): boolean {
  if (reply.error === null) return true;
  return reachedTheFunction(reply.status) && (reply.error.code ?? '') !== '';
}

const NOBODY_REPLIED = 0;

/**
 * Tells whether the account answered a read. postgrest-js turns a transport failure or a timeout
 * into a reply of its own, at status 0 with an empty code, which no server answer carries.
 */
export function readWasAnswered(reply: AccountReply): boolean {
  if (reply.error === null) return true;
  return reply.status !== NOBODY_REPLIED && (reply.error.code ?? '') !== '';
}
