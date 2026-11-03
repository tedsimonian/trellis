import {} from '@trellis/domain';

/** Two places is roughly 1 km, which costs nothing against a 9 to 11 km reanalysis grid. */
const WEATHER_CELL_COORDINATE_PRECISION = 2;

// Two decimal places is about a kilometre, finer than any reanalysis grid read here and too coarse to carry a house address.
export function climateCellKey(latitude: number, longitude: number): string {
  return `${roundCoordinate(latitude)},${roundCoordinate(longitude)}`;
}

export function roundCoordinate(value: number): number {
  const factor = 10 ** WEATHER_CELL_COORDINATE_PRECISION;
  return Math.round(value * factor) / factor;
}
