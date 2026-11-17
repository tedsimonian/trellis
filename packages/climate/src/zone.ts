import { celsiusToFahrenheit, hardinessZoneNumber } from '@trellis/domain';

const HALF_ZONE_WIDTH_F = 5;

const ZONE_1A_FLOOR_F = -60;

const MIN_ZONE = 1;

const MAX_ZONE = 13;

const HALVES_PER_ZONE = 2;

const LAST_HALF_ZONE_INDEX = MAX_ZONE * HALVES_PER_ZONE - 1;

/**
 * Names the USDA half-zone that a mean annual extreme minimum falls in. An official zone beats
 * this one where it exists: a reanalysis grid cannot see a city's heat island and reads about half
 * a zone cold there.
 */
export function deriveHardinessZone(meanAnnualExtremeMinC: number): string {
  const fahrenheit = celsiusToFahrenheit(meanAnnualExtremeMinC);
  const raw = Math.floor((fahrenheit - ZONE_1A_FLOOR_F) / HALF_ZONE_WIDTH_F);
  const index = Math.min(LAST_HALF_ZONE_INDEX, Math.max(0, raw));
  const zone = Math.floor(index / HALVES_PER_ZONE) + MIN_ZONE;
  const half = index % HALVES_PER_ZONE === 0 ? 'a' : 'b';
  return `${String(zone)}${half}`;
}

const HALF_ZONE_LABEL = /^\d{1,2}[ab]$/u;

export function halfZoneIndex(label: string): number | null {
  if (!HALF_ZONE_LABEL.test(label)) return null;
  const number = hardinessZoneNumber(label);
  if (number === null || number < MIN_ZONE || number > MAX_ZONE) return null;
  return (number - MIN_ZONE) * HALVES_PER_ZONE + (label.endsWith('b') ? 1 : 0);
}
