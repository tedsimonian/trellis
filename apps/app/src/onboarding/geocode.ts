import { locationSchema, type Location } from '@trellis/domain';
import { z } from 'zod';

// Open-Meteo needs no key and licenses its free tier for non-commercial use only.
// https://open-meteo.com/en/terms
const GEOCODING_HOST = 'https://geocoding-api.open-meteo.com';

const FORECAST_HOST = 'https://api.open-meteo.com';

const LOOKUP_TIMEOUT_MS = 10_000;

const MATCH_LIMIT = 5;

const TIMEZONE_PROBE_DAYS = 1;

const matchSchema = z.object({
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  country_code: z.string(),
  admin1: z.string().optional(),
});

const searchResponseSchema = z.object({ results: z.array(matchSchema).optional() });

const timezoneResponseSchema = z.object({ timezone: z.string() });

async function getJson(url: URL): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${url.hostname} returned ${String(response.status)}.`);
  }
  return response.json();
}

function labelOf(name: string, admin1: string | undefined): string {
  return admin1 === undefined ? name : `${name}, ${admin1}`;
}

export async function searchPlaces(name: string): Promise<readonly Location[]> {
  const url = new URL('/v1/search', GEOCODING_HOST);
  url.searchParams.set('name', name);
  url.searchParams.set('count', String(MATCH_LIMIT));
  const parsed = searchResponseSchema.parse(await getJson(url));
  return (parsed.results ?? []).map((match) =>
    locationSchema.parse({
      label: labelOf(match.name, match.admin1),
      latitude: match.latitude,
      longitude: match.longitude,
      timezone: match.timezone,
      country: match.country_code,
      admin1: match.admin1,
      source: 'manual',
    }),
  );
}

// Open-Meteo's forecast endpoint resolves the IANA timezone from the coordinate when `timezone`
// is `auto`. https://open-meteo.com/en/docs
async function timezoneAt(latitude: number, longitude: number): Promise<string> {
  const url = new URL('/v1/forecast', FORECAST_HOST);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', String(TIMEZONE_PROBE_DAYS));
  return timezoneResponseSchema.parse(await getJson(url)).timezone;
}

export interface DeviceFix {
  readonly latitude: number;
  readonly longitude: number;
  readonly city: string;
  readonly region: string | null;
  readonly country: string | null;
}

const UNKNOWN_COUNTRY = 'ZZ';

export async function placeFromDevice(fix: DeviceFix): Promise<Location> {
  const timezone = await timezoneAt(fix.latitude, fix.longitude);
  return locationSchema.parse({
    label: labelOf(fix.city, fix.region ?? undefined),
    latitude: fix.latitude,
    longitude: fix.longitude,
    timezone,
    country: fix.country ?? UNKNOWN_COUNTRY,
    admin1: fix.region ?? undefined,
    source: 'gps',
  });
}
