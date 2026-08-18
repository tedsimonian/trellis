/**
 * How many times one read is attempted before it is a failure.
 *
 * Three: one attempt and two retries. It is the figure this repository already
 * settled on for a flaky read in `packages/db/src/postgrest.ts`, whose reason
 * holds here too: a fault that survives two retries is not the kind a third
 * would clear.
 *
 * Open-Meteo's own published client asks for more. The snippet on every page of
 * its documentation is `retry(cache_session, retries=5, backoff_factor=0.2)`,
 * which is one attempt and five retries. Three is taken instead because that
 * client is a batch script and this read has somebody waiting on it: every
 * attempt can cost the whole of `timeoutMs`, and six of them would leave
 * somebody in front of a control that has been saying `Looking...` for minutes.
 * Three is inside the service's own ceiling rather than beyond it, which is the
 * direction that matters for a free tier.
 *
 * So the worst case a caller has to be willing to wait is three times its own
 * `timeoutMs` plus the backoff, which is 400 ms in total. The archive read is
 * thirty years of daily rows and carries the longer ceiling: a minute and a
 * half on the phone's thirty seconds, and just over a minute on the command
 * line's twenty second default. The forecast is a fortnight and carries ten
 * seconds on the phone, so thirty seconds and a bit, and the same twenty on the
 * command line.
 */
const READ_ATTEMPTS = 3;

/**
 * The base wait between attempts, in milliseconds, doubled per previous retry.
 *
 * Open-Meteo publishes `backoff_factor=0.2` in that same client. The factor is
 * urllib3's, and urllib3 publishes both what it means and when it applies:
 * `{backoff factor} * (2 ** ({number of previous retries}))`, applied "after the
 * second try (most errors are resolved immediately by a second try without a
 * delay)". So the first retry is immediate and the second waits 400 ms.
 */
const RETRY_BACKOFF_MS = 200;

/**
 * The first attempt that waits at all, counted from zero.
 *
 * Attempt 0 is the read itself and attempt 1 is the immediate retry urllib3
 * describes as resolving most errors "without a delay", so the backoff starts
 * at attempt 2.
 */
const FIRST_BACKED_OFF_ATTEMPT = 2;

/**
 * The statuses worth asking about again.
 *
 * `status_to_retry` in the same client, which is `(500, 502, 504)`. Everything
 * outside it is deliberate: a 400 is a coordinate or a window the service
 * refuses and will refuse again, and a 429 is the free tier's own rate limit,
 * which another request makes worse rather than better. See docs/licensing.md
 * for what that tier allows.
 */
const RETRYABLE_STATUSES: readonly number[] = [500, 502, 504];

/** One attempt: the body it answered with, or the reason another attempt might do better. */
type ReadAttempt =
  | { readonly read: true; readonly body: unknown }
  | { readonly read: false; readonly blink: string };

/**
 * How long to wait before an attempt.
 *
 * urllib3's formula is `{backoff factor} * (2 ** ({number of previous
 * retries}))` and it applies only after the second try, so the first attempt
 * and the first retry both wait nothing and the second retry waits 400 ms.
 *
 * @param attempt - Which attempt this is, counted from zero.
 * @returns The wait in milliseconds.
 */
function backoffMs(attempt: number): number {
  return attempt < FIRST_BACKED_OFF_ATTEMPT ? 0 : RETRY_BACKOFF_MS * 2 ** (attempt - 1);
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
 * What a thrown thing says, without assuming it is an `Error`.
 *
 * @param cause - Whatever was thrown.
 * @returns A sentence fragment naming it.
 */
function reasonOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/**
 * What a response that is not `ok` means.
 *
 * @param response - The response.
 * @param url - The URL it answers, named in the failure.
 * @returns The reason to try again.
 * @throws {Error} When the status is one no further attempt would clear.
 */
function statusBlink(response: Response, url: URL): string {
  if (RETRYABLE_STATUSES.includes(response.status)) {
    return `it returned ${String(response.status)}`;
  }
  throw new Error(`Open-Meteo returned ${String(response.status)} for ${url.pathname}.`);
}

/**
 * One read of one Open-Meteo URL.
 *
 * Three failures are blinks rather than answers, and they are the three
 * Open-Meteo's own client retries: the request never completing, which is a
 * dropped connection or the timeout firing, and a 500, 502 or 504. The third is
 * a body that would not read as JSON, which is the failure the walkthrough of
 * 17 August 2026 actually saw: the host accepted the connection and returned
 * nothing at all, for every coordinate, for about two minutes.
 * `packages/db/src/postgrest.ts` already names "a body that was not JSON" as
 * the transport fault that clears on its own, and this is the same fault.
 *
 * @param url - The URL to read.
 * @param timeoutMs - How long this attempt may take.
 * @returns The body it answered with, unparsed, or why to try again.
 * @throws {Error} When the status is one no further attempt would clear.
 */
async function attemptRead(url: URL, timeoutMs: number): Promise<ReadAttempt> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (cause) {
    return { read: false, blink: `it did not answer: ${reasonOf(cause)}` };
  }
  if (!response.ok) return { read: false, blink: statusBlink(response, url) };

  try {
    return { read: true, body: await response.json() };
  } catch (cause) {
    return { read: false, blink: `it sent nothing readable: ${reasonOf(cause)}` };
  }
}

/**
 * Reads one Open-Meteo URL, retrying a blink, and answers with the body unparsed.
 *
 * The retry is here rather than at any caller because the thing that blinks is
 * the service, not the caller, and it is one service however many hosts it
 * publishes. Four readers share this one policy: `pnpm climate:derive` and the
 * phone's own onboarding derive a climate cell from the reanalysis archive,
 * `pnpm weather:record` replays a real past week or a whole past season out of
 * the same archive, and `fetchForecast` reads the live forecast host for the
 * command line, the engine and the phone alike.
 *
 * The body comes back as `unknown` because each of those asks for different
 * variables and holds its own schema for the answer. That is also the line
 * between a blink and a refusal: a response that read as JSON and then failed a
 * caller's schema is the service and this code disagreeing about shape, and
 * asking twice gets the same answer, so the parse belongs outside the loop
 * rather than inside it.
 *
 * What the gardener sees is the point on the phone. The control that started
 * the read already draws its own working state for as long as it runs, which is
 * what `component-states.html` gives this product in place of a spinner, so a
 * retried blink is a longer pause under `Looking...` rather than the ruled card
 * that says the place could not be found. A read that keeps blinking still ends
 * in that card, and the answers behind it are still there.
 *
 * `timeoutMs` is the ceiling on one attempt and not on the whole read, so the
 * worst case is that ceiling times {@link READ_ATTEMPTS} plus the backoff.
 *
 * @param url - The URL to read.
 * @param timeoutMs - How long one attempt may take.
 * @returns Whatever Open-Meteo answered with, for the caller's own schema.
 * @throws {Error} When every attempt blinked, or on a status no attempt would clear.
 */
export async function readOpenMeteo(url: URL, timeoutMs: number): Promise<unknown> {
  let blink = '';
  for (let attempt = 0; attempt < READ_ATTEMPTS; attempt += 1) {
    await pause(backoffMs(attempt));
    const outcome = await attemptRead(url, timeoutMs);
    if (outcome.read) return outcome.body;
    blink = outcome.blink;
  }
  throw new Error(
    `Open-Meteo did not answer for ${url.pathname} in ` +
      `${String(READ_ATTEMPTS)} attempts: ${blink}`,
  );
}
