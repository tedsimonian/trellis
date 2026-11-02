const READ_ATTEMPTS = 3;

/** Open-Meteo's published client asks urllib3 for backoff_factor=0.2, whose wait is the factor times two to the power of previous retries. */
const RETRY_BACKOFF_MS = 200;

// urllib3 applies that backoff only after the second try, so the first retry waits nothing.
const FIRST_BACKED_OFF_ATTEMPT = 2;

// A 429 is the free tier's own rate limit, which another request makes worse rather than better.
const RETRYABLE_STATUSES: readonly number[] = [500, 502, 504];

type ReadAttempt =
  | { readonly read: true; readonly body: unknown }
  | { readonly read: false; readonly failure: string };

function backoffMs(attempt: number): number {
  return attempt < FIRST_BACKED_OFF_ATTEMPT ? 0 : RETRY_BACKOFF_MS * 2 ** (attempt - 1);
}

async function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function reasonOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function statusFailure(response: Response, url: URL): string {
  if (RETRYABLE_STATUSES.includes(response.status)) {
    return `it returned ${String(response.status)}`;
  }
  throw new Error(`Open-Meteo returned ${String(response.status)} for ${url.pathname}.`);
}

// Open-Meteo can accept a connection and then answer with a body that is not JSON, which clears on its own.
async function attemptRead(url: URL, timeoutMs: number): Promise<ReadAttempt> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (cause) {
    return { read: false, failure: `it did not answer: ${reasonOf(cause)}` };
  }
  if (!response.ok) return { read: false, failure: statusFailure(response, url) };

  try {
    return { read: true, body: await response.json() };
  } catch (cause) {
    return { read: false, failure: `it sent nothing readable: ${reasonOf(cause)}` };
  }
}

export async function readOpenMeteo(url: URL, timeoutMs: number): Promise<unknown> {
  let failure = '';
  for (let attempt = 0; attempt < READ_ATTEMPTS; attempt += 1) {
    await pause(backoffMs(attempt));
    const outcome = await attemptRead(url, timeoutMs);
    if (outcome.read) return outcome.body;
    failure = outcome.failure;
  }
  throw new Error(
    `Open-Meteo did not answer for ${url.pathname} in ` +
      `${String(READ_ATTEMPTS)} attempts: ${failure}`,
  );
}
