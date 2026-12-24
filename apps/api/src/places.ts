import { z } from 'zod';

const PLACE_SEARCH = 'https://geocoding-api.open-meteo.com/v1/search';
const PLACE_TIMEOUT_MS = 10_000;
const PLACE_MATCHES = 5;

const placeHitSchema = z.object({
  name: z.string().min(1),
  admin1: z.string().min(1).optional(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  country_code: z.string().min(1),
});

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
  const body = z
    .object({ results: z.array(placeHitSchema).optional() })
    .parse(await response.json());
  return (body.results ?? []).map((hit) => ({
    lookup_name: lookupName(hit),
    latitude: hit.latitude,
    longitude: hit.longitude,
    timezone: hit.timezone,
    country_code: hit.country_code,
  }));
}

export function placeMatchesLookup(
  matches: readonly PlaceMatch[],
  chosen: Pick<PlaceMatch, 'lookup_name' | 'latitude' | 'longitude'>,
): PlaceMatch | undefined {
  return matches.find(
    (match) =>
      match.lookup_name === chosen.lookup_name &&
      match.latitude === chosen.latitude &&
      match.longitude === chosen.longitude,
  );
}
