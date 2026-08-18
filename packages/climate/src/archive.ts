import { CLIMATE_NORMAL_PERIOD_YEARS, SOIL_TEMPERATURE_DEPTH_CM } from '@trellis/domain';
import { z } from 'zod';

import type { ArchiveDay } from './derive.js';

/**
 * The reanalysis dataset the derivation reads.
 *
 * ERA5-Land rather than ERA5, because the land model runs at a finer grid and
 * resolves the surface a garden actually sits on. It is the same dataset the
 * hardiness derivation uses, so the zone and the frost bands cannot disagree
 * about the temperature series they came from.
 */
const ARCHIVE_MODEL = 'era5_land';

/**
 * The soil temperature band Open-Meteo publishes that contains the reference depth.
 *
 * The archive exposes fixed bands rather than an arbitrary depth. The 0 to 7 cm
 * band is the one that contains the 6 cm reference depth the sowing rules use,
 * so it is read directly rather than interpolated between two bands. The daily
 * aggregate is a mean; the archive publishes no daily minimum or maximum for
 * soil, and an hourly request over a thirty year normal is a quarter of a
 * million rows for a number that only has to answer "has the ground warmed up".
 */
const SOIL_TEMPERATURE_VARIABLE = 'soil_temperature_0_to_7cm_mean';

/** The last complete year the archive is guaranteed to hold, relative to today. */
const ARCHIVE_LAG_YEARS = 2;

const archiveResponseSchema = z.object({
  daily: z.object({
    time: z.array(z.string()),
    temperature_2m_min: z.array(z.number().nullable()),
    [SOIL_TEMPERATURE_VARIABLE]: z.array(z.number().nullable()).optional(),
  }),
});

/** What a single archive request needs to know. */
export interface ArchiveRequest {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly timeoutMs: number;
}

/**
 * The window the climate normal covers, ending at the last year the archive holds.
 *
 * @param today - The date the caller considers now, injected rather than read.
 * @returns Inclusive start and end dates.
 */
export function climateNormalWindow(today: Date): { startDate: string; endDate: string } {
  const endYear = today.getUTCFullYear() - ARCHIVE_LAG_YEARS;
  const startYear = endYear - CLIMATE_NORMAL_PERIOD_YEARS + 1;
  return { startDate: `${String(startYear)}-01-01`, endDate: `${String(endYear)}-12-31` };
}

/** One request to the Open-Meteo reanalysis archive, in the API's own terms. */
export interface ArchiveQuery {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly timezone: string;
  /** Daily variable names, exactly as the API spells them. */
  readonly daily: readonly string[];
  /** Reanalysis models to ask, in preference order. */
  readonly models: readonly string[];
}

/**
 * Builds an archive URL.
 *
 * The reanalysis archive is read twice for two different reasons: the climate
 * normals here, and the observed weather a simulator run replays. Both talk to
 * the same endpoint with the same parameter names, and the vendor's spelling of
 * those names belongs in one place rather than two.
 *
 * @param query - What to ask for.
 * @returns The URL to fetch.
 */
export function archiveUrl(query: ArchiveQuery): URL {
  const url = new URL('/v1/archive', query.host);
  url.searchParams.set('latitude', String(query.latitude));
  url.searchParams.set('longitude', String(query.longitude));
  url.searchParams.set('start_date', query.startDate);
  url.searchParams.set('end_date', query.endDate);
  url.searchParams.set('daily', query.daily.join(','));
  url.searchParams.set('models', query.models.join(','));
  url.searchParams.set('timezone', query.timezone);
  return url;
}

/**
 * How many times one archive read is attempted before it is a failure.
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
 * `timeoutMs` plus the backoff, which is 400 ms in total. On the phone's thirty
 * second archive ceiling that is a minute and a half, and on the command line's
 * twenty second default it is just over a minute.
 */
const ARCHIVE_ATTEMPTS = 3;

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
 * outside it is deliberate: a 400 is a coordinate or a window the archive
 * refuses and will refuse again, and a 429 is the free tier's own rate limit,
 * which another request makes worse rather than better. See docs/licensing.md
 * for what that tier allows.
 */
const RETRYABLE_STATUSES: readonly number[] = [500, 502, 504];

/** One attempt: the body it answered with, or the reason another attempt might do better. */
type ArchiveAttempt =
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
  throw new Error(`The archive returned ${String(response.status)} for ${url.pathname}.`);
}

/**
 * The rows an archive response carries, with nulls dropped rather than filled in.
 *
 * @param parsed - The response, already through the schema.
 * @returns One row per day the archive holds a minimum for.
 */
function daysFrom(parsed: z.infer<typeof archiveResponseSchema>): readonly ArchiveDay[] {
  const soil = parsed.daily[SOIL_TEMPERATURE_VARIABLE] ?? [];
  const days: ArchiveDay[] = [];
  parsed.daily.time.forEach((date, index) => {
    const minimum = parsed.daily.temperature_2m_min[index];
    if (typeof minimum !== 'number') return;
    days.push({ date, temperatureMinC: minimum, soilTemperatureC: soil[index] ?? null });
  });
  return days;
}

/**
 * One read of the archive.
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
 * @param url - The archive URL to read.
 * @param timeoutMs - How long this attempt may take.
 * @returns The body it answered with, unparsed, or why to try again.
 * @throws {Error} When the status is one no further attempt would clear.
 */
async function attemptArchive(url: URL, timeoutMs: number): Promise<ArchiveAttempt> {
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
 * Reads one archive URL, retrying a blink, and answers with the body unparsed.
 *
 * The retry is here rather than at any caller because the thing that blinks is
 * the service, not the caller. Three read the same host through this one
 * function and so share one policy: `pnpm climate:derive` and the phone's own
 * onboarding derive a climate cell, and `pnpm weather:record` replays a real
 * past week or a whole past season into `data/fixtures/weather`.
 *
 * The body comes back as `unknown` because each of those asks the archive for
 * different variables and holds its own schema for the answer. That is also the
 * line between a blink and a refusal: a response that read as JSON and then
 * failed a caller's schema is the archive and this code disagreeing about
 * shape, and asking twice gets the same answer, so the parse belongs outside
 * the loop rather than inside it.
 *
 * What the gardener sees is the point on the phone. The control that started
 * the read already draws its own working state for as long as it runs, which is
 * what `component-states.html` gives this product in place of a spinner, so a
 * retried blink is a longer pause under `Looking...` rather than the ruled card
 * that says the place could not be found. A read that keeps blinking still ends
 * in that card, and the answers behind it are still there.
 *
 * `timeoutMs` is the ceiling on one attempt and not on the whole read, so the
 * worst case is that ceiling times {@link ARCHIVE_ATTEMPTS} plus the backoff.
 *
 * @param url - The archive URL to read.
 * @param timeoutMs - How long one attempt may take.
 * @returns Whatever the archive answered with, for the caller's own schema.
 * @throws {Error} When every attempt blinked, or on a status no attempt would clear.
 */
export async function readArchive(url: URL, timeoutMs: number): Promise<unknown> {
  let blink = '';
  for (let attempt = 0; attempt < ARCHIVE_ATTEMPTS; attempt += 1) {
    await pause(backoffMs(attempt));
    const outcome = await attemptArchive(url, timeoutMs);
    if (outcome.read) return outcome.body;
    blink = outcome.blink;
  }
  throw new Error(
    `The archive did not answer for ${url.pathname} in ` +
      `${String(ARCHIVE_ATTEMPTS)} attempts: ${blink}`,
  );
}

/**
 * Fetches a daily minimum temperature and soil temperature series, retrying a blink.
 *
 * @param request - Host, coordinate, window and per-attempt timeout.
 * @returns One row per day, with nulls dropped rather than filled in.
 * @throws {Error} When every attempt blinked, or on a status or shape no attempt would clear.
 */
export async function fetchArchive(request: ArchiveRequest): Promise<readonly ArchiveDay[]> {
  const url = archiveUrl({
    ...request,
    daily: ['temperature_2m_min', SOIL_TEMPERATURE_VARIABLE],
    models: [ARCHIVE_MODEL],
  });
  const body = await readArchive(url, request.timeoutMs);
  return daysFrom(archiveResponseSchema.parse(body));
}

/** A sentence a person can check, recording exactly what was read and from where. */
export function archiveSourceNote(request: ArchiveRequest): string {
  return (
    `Derived from Open-Meteo ${ARCHIVE_MODEL} daily minimum air temperature and ` +
    `${String(SOIL_TEMPERATURE_DEPTH_CM)} cm soil temperature at ${String(request.latitude)},` +
    `${String(request.longitude)} for ${request.startDate} to ${request.endDate}, ` +
    `timezone ${request.timezone}.`
  );
}
