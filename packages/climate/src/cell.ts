const WEATHER_CELL_COORDINATE_PRECISION = 2;

export function climateCellKey(latitude: number, longitude: number): string {
  return `${roundCoordinate(latitude)},${roundCoordinate(longitude)}`;
}

export function roundCoordinate(value: number): number {
  const factor = 10 ** WEATHER_CELL_COORDINATE_PRECISION;
  return Math.round(value * factor) / factor;
}
