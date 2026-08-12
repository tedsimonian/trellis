import { locationSchema, type Location } from '@trellis/domain';
import { z } from 'zod';

/**
 * Turning a place into a coordinate, and a coordinate into a place.
 *
 * Onboarding has two ways in and they meet here. A gardener who presses the
 * button gives a coordinate and needs a name and a timezone; a gardener who
 * types a town gives a name and needs everything else. Both end holding a
 * `Location`, which is the shape `garden_spaces.location` stores and the shape
 * the climate derivation reads.
 *
 * Both are Open-Meteo, which is the same service `pnpm climate:derive` and
 * `pnpm weather:record` already read and the reason nothing here carries a key.
 * The free tier is non-commercial: see `docs/licensing.md`, which is a release
 * gate rather than a preference.
 *
 * The timezone is read from the coordinate rather than from the device, which
 * `locationSchema` states as a rule: "IANA timezone. Taken from the location,
 * never from the device." A gardener planning a Minneapolis garden from Seoul
 * is the case that rule exists for, and it is how this repository's own
 * fixtures are used.
 */

/** Where the geocoder lives. The same free host `climate:derive` reads. */
const GEOCODING_HOST = 'https://geocoding-api.open-meteo.com';

/** Where the forecast lives, which is also what resolves a timezone. */
const FORECAST_HOST = 'https://api.open-meteo.com';

/**
 * How long any of these may take before it is a failure.
 *
 * Ten seconds, which is what `packages/config` defaults every other Open-Meteo
 * request in this repository to. A gardener is watching a spinner, so the
 * number that matters is the one at which they would have given up anyway.
 */
const LOOKUP_TIMEOUT_MS = 10_000;

/**
 * How many matches a search offers.
 *
 * Five, because a gardener typing a town name is disambiguating rather than
 * browsing, and a list longer than a glance is a different control.
 */
const MATCH_LIMIT = 5;

/** The one day of forecast a timezone lookup asks for, which is the smallest legal ask. */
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

/**
 * Reads a URL as JSON, under a timeout.
 *
 * @param url - The request.
 * @returns The parsed body.
 * @throws {Error} On a transport failure, a timeout, or a status that is not ok.
 */
async function getJson(url: URL): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${url.hostname} returned ${String(response.status)}.`);
  }
  return response.json();
}

/**
 * What a place is called on one line.
 *
 * The town and its region, which is how `data/fixtures` writes every label it
 * has: "Minneapolis, MN". A match with no region is written as its town alone
 * rather than with an empty half.
 *
 * @param name - The town.
 * @param admin1 - The region, where the geocoder gave one.
 * @returns The label.
 */
function labelOf(name: string, admin1: string | undefined): string {
  return admin1 === undefined ? name : `${name}, ${admin1}`;
}

/**
 * Every place that answers to this name.
 *
 * @param name - What the gardener typed.
 * @returns The matches, in the geocoder's own order, which is by population.
 * @throws {Error} On a transport failure, a timeout, or a response the schema rejects.
 */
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

/**
 * The IANA timezone at a coordinate.
 *
 * The forecast endpoint resolves it from the coordinate when it is asked for
 * `auto`, so this is the same service answering the same question the archive
 * request will ask it a moment later. One day of forecast is the smallest thing
 * it will answer with.
 *
 * @param latitude - Degrees north.
 * @param longitude - Degrees east.
 * @returns The timezone.
 * @throws {Error} On a transport failure, a timeout, or a response the schema rejects.
 */
async function timezoneAt(latitude: number, longitude: number): Promise<string> {
  const url = new URL('/v1/forecast', FORECAST_HOST);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', String(TIMEZONE_PROBE_DAYS));
  return timezoneResponseSchema.parse(await getJson(url)).timezone;
}

/** What the device knew about where it is, before this module made a place of it. */
export interface DeviceFix {
  readonly latitude: number;
  readonly longitude: number;
  /**
   * The town, from the device's own reverse geocoder.
   *
   * A fix with no town is not a place, and the screen routes to the town
   * question rather than labelling the garden with its own coordinate. That
   * path is a first-class one already, so the failure costs nothing.
   */
  readonly city: string;
  /** The region, where it gave one. */
  readonly region: string | null;
  /** The two-letter country, where it gave one. */
  readonly country: string | null;
}

/**
 * What the country falls back to when the device's reverse geocoder gave none.
 *
 * `locationSchema` requires two letters and `defaultUnitPreferences` reads the
 * field to decide whether the gardener sees feet or metres. The empty case is
 * an Android device that answered with a coordinate and no address at all,
 * which happens offline; every unit in the product is metric unless the country
 * says otherwise, so this is the value that changes nothing.
 */
const UNKNOWN_COUNTRY = 'ZZ';

/**
 * The place a device fix turns into.
 *
 * The label comes from the device, because the operating system's own reverse
 * geocoder is the one thing here that works with no network. Everything the
 * schema needs and the device did not give comes from the coordinate.
 *
 * @param fix - What `expo-location` returned.
 * @returns The place, ready to derive a climate cell for.
 * @throws {Error} When the timezone cannot be resolved.
 */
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
