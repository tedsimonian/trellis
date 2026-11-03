import { SOIL_TEMPERATURE_DEPTH_CM } from '@trellis/domain';
import {
  readOpenMeteo,
  SOIL_TEMPERATURE_VARIABLE,
  TEMPERATURE_MIN_VARIABLE,
} from '@trellis/open-meteo';
import { z } from 'zod';

import type { ArchiveDay } from './derive.js';

/** Thirty years is the standard climate-normal period NOAA and ECCC publish against. */
const CLIMATE_NORMAL_PERIOD_YEARS = 30;

/** ERA5-Land runs at a roughly 9 km grid, finer than ERA5, and resolves the surface a garden sits on. */
const ARCHIVE_MODEL = 'era5_land';

/** The last complete year the archive is guaranteed to hold, relative to today. */
const ARCHIVE_LAG_YEARS = 2;

const archiveResponseSchema = z.object({
  daily: z.object({
    time: z.array(z.string()),
    [TEMPERATURE_MIN_VARIABLE]: z.array(z.number().nullable()),
    [SOIL_TEMPERATURE_VARIABLE]: z.array(z.number().nullable()).optional(),
  }),
});

export interface ArchiveRequest {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly timeoutMs: number;
}

export function climateNormalWindow(today: Date): { startDate: string; endDate: string } {
  const endYear = today.getUTCFullYear() - ARCHIVE_LAG_YEARS;
  const startYear = endYear - CLIMATE_NORMAL_PERIOD_YEARS + 1;
  return { startDate: `${String(startYear)}-01-01`, endDate: `${String(endYear)}-12-31` };
}

export interface ArchiveQuery {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly timezone: string;
  /** Daily variable names, exactly as the API spells them. */
  readonly daily: readonly string[];
  readonly models: readonly string[];
}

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

function daysFrom(parsed: z.infer<typeof archiveResponseSchema>): readonly ArchiveDay[] {
  const soil = parsed.daily[SOIL_TEMPERATURE_VARIABLE] ?? [];
  const days: ArchiveDay[] = [];
  parsed.daily.time.forEach((date, index) => {
    const minimum = parsed.daily[TEMPERATURE_MIN_VARIABLE][index];
    if (typeof minimum !== 'number') return;
    days.push({ date, temperatureMinC: minimum, soilTemperatureC: soil[index] ?? null });
  });
  return days;
}

export async function fetchArchive(request: ArchiveRequest): Promise<readonly ArchiveDay[]> {
  const url = archiveUrl({
    ...request,
    daily: [TEMPERATURE_MIN_VARIABLE, SOIL_TEMPERATURE_VARIABLE],
    models: [ARCHIVE_MODEL],
  });
  const body = await readOpenMeteo(url, request.timeoutMs);
  return daysFrom(archiveResponseSchema.parse(body));
}

export function archiveSourceNote(request: ArchiveRequest): string {
  return (
    `Derived from Open-Meteo ${ARCHIVE_MODEL} daily minimum air temperature and ` +
    `${String(SOIL_TEMPERATURE_DEPTH_CM)} cm soil temperature at ${String(request.latitude)},` +
    `${String(request.longitude)} for ${request.startDate} to ${request.endDate}, ` +
    `timezone ${request.timezone}.`
  );
}
