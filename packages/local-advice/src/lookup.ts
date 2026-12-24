import { climateCellKey } from '@trellis/climate/pure';

import { LOCAL_ADVICE_PLACES } from './generated/records.js';
import type {
  LocalAdvice,
  LocalAdviceFact,
  LocalAdviceKind,
  LocalAdvicePlace,
  LocalAdvicePlaceAt,
} from './schema.js';

function factsOfKind(
  facts: readonly LocalAdviceFact[],
  kind: LocalAdviceKind,
): readonly LocalAdviceFact[] {
  return facts.filter((fact) => fact.kind === kind);
}

function admin1Matches(place: LocalAdvicePlace, location: LocalAdvicePlaceAt): boolean {
  const wanted = place.match.admin1;
  if (wanted === undefined || location.admin1 === undefined) return false;
  return location.country === place.country && location.admin1 === wanted;
}

function climateCellMatches(place: LocalAdvicePlace, location: LocalAdvicePlaceAt): boolean {
  if (!place.match.climate_cell) return false;
  return place.cell_key === climateCellKey(location.latitude, location.longitude);
}

function countryMatches(place: LocalAdvicePlace, location: LocalAdvicePlaceAt): boolean {
  return place.match.country && location.country === place.country;
}

/**
 * Says whether a curated place covers this garden. A climate-cell match uses the same rounding as
 * the weather cell. An admin1 or country match uses the names the location lookup stored.
 */
export function placeCovers(place: LocalAdvicePlace, location: LocalAdvicePlaceAt): boolean {
  if (climateCellMatches(place, location)) return true;
  if (admin1Matches(place, location)) return true;
  return countryMatches(place, location);
}

function mergedFacts(places: readonly LocalAdvicePlace[]): readonly LocalAdviceFact[] {
  const seen = new Set<string>();
  const facts: LocalAdviceFact[] = [];
  for (const place of places) {
    for (const fact of place.facts) {
      const key = `${fact.kind}:${fact.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      facts.push(fact);
    }
  }
  return facts;
}

/**
 * Collects the sourced insects, diseases and wildlife that cover this garden. An empty result is
 * thin sources, never a guessed pest list.
 *
 * @param places - the curated places to search; defaults to the generated catalogue
 */
export function localAdviceAt(
  location: LocalAdvicePlaceAt,
  places: readonly LocalAdvicePlace[] = LOCAL_ADVICE_PLACES,
): LocalAdvice {
  const covering = places.filter((place) => placeCovers(place, location));
  const facts = mergedFacts(covering);
  return {
    cell_key: climateCellKey(location.latitude, location.longitude),
    sources_thin: facts.length === 0,
    insects: factsOfKind(facts, 'insect'),
    diseases: factsOfKind(facts, 'disease'),
    wildlife: factsOfKind(facts, 'wildlife'),
  };
}
