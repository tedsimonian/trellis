import { CLIMATE_NORMAL_PERIOD_YEARS, SOIL_TEMPERATURE_DEPTH_CM } from '@trellis/domain';
import { readOpenMeteo } from '@trellis/open-meteo';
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
 * Fetches a daily minimum temperature and soil temperature series, retrying a blink.
 *
 * `readOpenMeteo` is where the retry lives, because the thing that blinks is the
 * service rather than this reader. `timeoutMs` stays the ceiling on one attempt,
 * so the worst case is that ceiling three times over plus the backoff.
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
  const body = await readOpenMeteo(url, request.timeoutMs);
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
