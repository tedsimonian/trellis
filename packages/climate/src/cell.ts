import { WEATHER_CELL_COORDINATE_PRECISION } from '@trellis/domain';

/**
 * The cache key for a coordinate.
 *
 * Coordinates are rounded before anything else touches them, so two gardens in
 * the same neighbourhood share one weather row and one climate reference rather
 * than each holding a private copy of the same grid cell. Two decimal places is
 * about a kilometre, which is finer than any reanalysis grid the project reads
 * and coarse enough that a house address does not survive in the key.
 *
 * @param latitude - Degrees north, unrounded.
 * @param longitude - Degrees east, unrounded.
 * @returns A stable key of the form `44.98,-93.26`.
 */
export function climateCellKey(latitude: number, longitude: number): string {
  return `${roundCoordinate(latitude)},${roundCoordinate(longitude)}`;
}

/** Rounds one coordinate to the shared grid resolution. */
export function roundCoordinate(value: number): number {
  const factor = 10 ** WEATHER_CELL_COORDINATE_PRECISION;
  return Math.round(value * factor) / factor;
}
