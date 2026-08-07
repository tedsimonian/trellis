/**
 * Width of one USDA plant hardiness half-zone, in degrees Fahrenheit.
 *
 * The USDA Plant Hardiness Zone Map divides the mean annual extreme minimum
 * temperature into 10 F zones, each split into a 5 F "a" and "b" half. The map
 * is published in Fahrenheit, so the arithmetic is done in Fahrenheit and the
 * result converted, rather than restating the boundaries in Celsius and
 * accumulating a rounding error at every edge.
 */
const HALF_ZONE_WIDTH_F = 5;

/** The bottom of zone 1a, in degrees Fahrenheit. Zone 1a is -60 F to -55 F. */
const ZONE_1A_FLOOR_F = -60;

/** The lowest zone number the USDA map defines. */
const MIN_ZONE = 1;

/** The highest zone number the USDA map defines. */
const MAX_ZONE = 13;

/** The index of zone 13b, counting half-zones from 1a at zero. */
const LAST_HALF_ZONE_INDEX = MAX_ZONE * 2 - 1;

/** Converts Celsius to Fahrenheit, which is the unit the zone map is defined in. */
function toFahrenheit(celsius: number): number {
  return celsius * (9 / 5) + 32;
}

/**
 * The USDA hardiness zone for a mean annual extreme minimum temperature.
 *
 * This is the derived zone, not the official one. An official map beats it
 * wherever one exists, because a reanalysis grid cannot see an urban heat
 * island and runs about half a zone cold in a city. The derived value is kept
 * alongside the official one so the two can be compared rather than silently
 * substituted.
 *
 * @param meanAnnualExtremeMinC - The mean of the yearly minimum temperatures
 *                                over the climate normal period, in Celsius.
 * @returns A zone label such as `5a`, clamped to the map's own range.
 */
export function deriveHardinessZone(meanAnnualExtremeMinC: number): string {
  const fahrenheit = toFahrenheit(meanAnnualExtremeMinC);
  const raw = Math.floor((fahrenheit - ZONE_1A_FLOOR_F) / HALF_ZONE_WIDTH_F);
  // Clamp the half-zone index rather than the zone number. Clamping only the
  // number leaves the "a" or "b" half derived from an index the map does not
  // have, which produced "1b" for a temperature colder than zone 1a's floor.
  const index = Math.min(LAST_HALF_ZONE_INDEX, Math.max(0, raw));
  const zone = Math.floor(index / 2) + MIN_ZONE;
  const half = index % 2 === 0 ? 'a' : 'b';
  return `${String(zone)}${half}`;
}
