import { celsiusToFahrenheit, hardinessZoneNumber } from '@trellis/domain';

/** The USDA map divides the mean annual extreme minimum into 10 F zones, each split into 5 F halves. https://planthardiness.ars.usda.gov */
const HALF_ZONE_WIDTH_F = 5;

/** The bottom of zone 1a, in degrees Fahrenheit. Zone 1a is -60 F to -55 F. */
const ZONE_1A_FLOOR_F = -60;

/** The lowest zone number the USDA map defines. */
const MIN_ZONE = 1;

/** The highest zone number the USDA map defines. */
const MAX_ZONE = 13;

const HALVES_PER_ZONE = 2;

const LAST_HALF_ZONE_INDEX = MAX_ZONE * HALVES_PER_ZONE - 1;

// A reanalysis grid cannot see an urban heat island and runs about half a zone cold in a city, so an official map beats this.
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
