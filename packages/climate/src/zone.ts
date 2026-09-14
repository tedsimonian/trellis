/** The USDA map divides the mean annual extreme minimum into 10 F zones, each split into 5 F halves. https://planthardiness.ars.usda.gov */
const HALF_ZONE_WIDTH_F = 5;

/** The bottom of zone 1a, in degrees Fahrenheit. Zone 1a is -60 F to -55 F. */
const ZONE_1A_FLOOR_F = -60;

/** The lowest zone number the USDA map defines. */
const MIN_ZONE = 1;

/** The highest zone number the USDA map defines. */
const MAX_ZONE = 13;

const LAST_HALF_ZONE_INDEX = MAX_ZONE * 2 - 1;

function toFahrenheit(celsius: number): number {
  return celsius * (9 / 5) + 32;
}

// A reanalysis grid cannot see an urban heat island and runs about half a zone cold in a city, so an official map beats this.
export function deriveHardinessZone(meanAnnualExtremeMinC: number): string {
  const fahrenheit = toFahrenheit(meanAnnualExtremeMinC);
  const raw = Math.floor((fahrenheit - ZONE_1A_FLOOR_F) / HALF_ZONE_WIDTH_F);
  const index = Math.min(LAST_HALF_ZONE_INDEX, Math.max(0, raw));
  const zone = Math.floor(index / 2) + MIN_ZONE;
  const half = index % 2 === 0 ? 'a' : 'b';
  return `${String(zone)}${half}`;
}

const ZONE_LABEL = /^(?<number>\d{1,2})(?<half>[ab])$/u;

export function halfZoneIndex(label: string): number | null {
  const groups = ZONE_LABEL.exec(label)?.groups;
  if (groups === undefined) return null;
  const number = Number(groups['number']);
  if (number < MIN_ZONE || number > MAX_ZONE) return null;
  return (number - MIN_ZONE) * 2 + (groups['half'] === 'b' ? 1 : 0);
}
