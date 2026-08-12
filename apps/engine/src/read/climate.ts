import { climateCellKey, guardFrostDates, type GuardedClimate } from '@trellis/climate/pure';
import { climateCellSchema } from '@trellis/domain';

import { climateCellRowSchema, type ClimateCellRow } from '../rows.js';
import { readOne, type EngineClient } from '../supabase.js';

/**
 * The climate reference for a garden, after the terrain guard has had its say.
 *
 * `climate_cells` records what the archive measured. Where that measurement
 * cannot be trusted, which is mountain terrain, the guard is what the gardener
 * is planned against instead. It runs here, between reading the cell and
 * planning against it, because every edge that plans against a cell has to run
 * it and doing it inside the read is what stops one of them forgetting.
 *
 * A missing cell is a refusal rather than a derivation. Deriving one is an
 * archive fetch of decades of daily temperatures, which is not a thing to do
 * inside a scheduled pass, and inventing one is not a thing to do at all.
 */

/** Turns the three percentile columns of one frost band into the band. */
function band(
  p10: number,
  p50: number,
  p90: number,
): { p10_day_of_year: number; p50_day_of_year: number; p90_day_of_year: number } {
  return { p10_day_of_year: p10, p50_day_of_year: p50, p90_day_of_year: p90 };
}

/** Turns a row into the domain's own cell. */
function cellFrom(row: ClimateCellRow): unknown {
  return {
    cell_key: row.cell_key,
    latitude: row.latitude,
    longitude: row.longitude,
    hardiness_zone: row.hardiness_zone,
    zone_source: row.zone_source,
    mean_annual_extreme_min_c: row.mean_annual_extreme_min_c,
    last_spring_frost: band(row.last_frost_doy_p10, row.last_frost_doy_p50, row.last_frost_doy_p90),
    first_autumn_frost: band(
      row.first_frost_doy_p10,
      row.first_frost_doy_p50,
      row.first_frost_doy_p90,
    ),
    growing_season_days: row.growing_season_days,
    soil_temp_10c_day_of_year: row.soil_temp_10c_doy,
    source_note: row.source_note,
    computed_at: row.computed_at,
    ...(row.derived_hardiness_zone === null
      ? {}
      : { derived_hardiness_zone: row.derived_hardiness_zone }),
  };
}

/**
 * Reads the climate cell a garden sits in.
 *
 * @param client - The database client.
 * @param latitude - The garden's latitude.
 * @param longitude - The garden's longitude.
 * @returns The guarded cell and whatever the guard had to say.
 * @throws {Error} When no cell has been derived for that coordinate. The pass
 *   stops rather than planning a season against a climate nobody measured.
 */
export async function readClimateCell(
  client: EngineClient,
  latitude: number,
  longitude: number,
): Promise<GuardedClimate> {
  const key = climateCellKey(latitude, longitude);
  const row = await readOne(
    'climate_cells',
    () => client.from('climate_cells').select('*').eq('cell_key', key),
    climateCellRowSchema,
  );
  if (row === null) {
    throw new Error(
      `No climate cell for ${key}. Derive one with pnpm climate:derive and load it before this garden can be planned for.`,
    );
  }
  return guardFrostDates(climateCellSchema.parse(cellFrom(row)));
}
