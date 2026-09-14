import { WEATHER_CELL_COORDINATE_PRECISION } from '@trellis/domain';

// Two decimal places is about a kilometre, finer than any reanalysis grid read here and too coarse to carry a house address.
export function climateCellKey(latitude: number, longitude: number): string {
  return `${roundCoordinate(latitude)},${roundCoordinate(longitude)}`;
}

export function roundCoordinate(value: number): number {
  const factor = 10 ** WEATHER_CELL_COORDINATE_PRECISION;
  return Math.round(value * factor) / factor;
}
