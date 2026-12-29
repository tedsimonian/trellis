import { z } from 'zod';

const PLACE_SEARCH = 'https://geocoding-api.open-meteo.com/v1/search';
const PLACE_TIMEOUT_MS = 10_000;
const PLACE_MATCHES = 5;
const SAME_PLACE_KM = 100;
const EARTH_RADIUS_KM = 6371;
const HALF_TURN_DEGREES = 180;

const placeHitSchema = z.object({
  name: z.string().min(1),
  admin1: z.string().min(1).optional(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  country_code: z.string().min(1),
});

const placeAnswerSchema = z.object({ results: z.array(placeHitSchema).optional() });

export interface PlaceMatch {
  readonly lookup_name: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly country_code: string;
}

function lookupName(hit: z.infer<typeof placeHitSchema>): string {
  return hit.admin1 === undefined ? hit.name : `${hit.name}, ${hit.admin1}`;
}

export async function searchPlaces(query: string): Promise<readonly PlaceMatch[]> {
  const url = new URL(PLACE_SEARCH);
  url.searchParams.set('name', query);
  url.searchParams.set('count', String(PLACE_MATCHES));
  const response = await fetch(url, { signal: AbortSignal.timeout(PLACE_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Place lookup returned ${String(response.status)}.`);
  const body = placeAnswerSchema.safeParse(await response.json());
  if (!body.success) throw new Error('Place lookup returned an answer this API cannot read.');
  return (body.data.results ?? []).map((hit) => ({
    lookup_name: lookupName(hit),
    latitude: hit.latitude,
    longitude: hit.longitude,
    timezone: hit.timezone,
    country_code: hit.country_code,
  }));
}

export type ChosenPlace = Pick<PlaceMatch, 'latitude' | 'longitude' | 'timezone'> & {
  readonly country_code: string | null;
};

/**
 * Finds the looked-up place a chosen place stands for. A phone's own fix is not the city's centre
 * and the lookup renames regions over time, so nearness, timezone and any country given decide.
 */
export function placeMatchesLookup(
  matches: readonly PlaceMatch[],
  chosen: ChosenPlace,
): PlaceMatch | undefined {
  return matches.find(
    (match) =>
      match.timezone === chosen.timezone &&
      (chosen.country_code === null || match.country_code === chosen.country_code) &&
      kilometresBetween(match, chosen) <= SAME_PLACE_KM,
  );
}

type Coordinate = Pick<PlaceMatch, 'latitude' | 'longitude'>;

function kilometresBetween(from: Coordinate, to: Coordinate): number {
  const fromLatitude = radians(from.latitude);
  const toLatitude = radians(to.latitude);
  const halfNorth = Math.sin((toLatitude - fromLatitude) / 2);
  const halfEast = Math.sin(radians(to.longitude - from.longitude) / 2);
  const chord = halfNorth ** 2 + Math.cos(fromLatitude) * Math.cos(toLatitude) * halfEast ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(chord));
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / HALF_TURN_DEGREES;
}
