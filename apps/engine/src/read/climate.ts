import { climateCellKey, guardFrostDates, type GuardedClimate } from '@trellis/climate/pure';
import { climateCellSchema } from '@trellis/domain';

import { climateCellRowSchema, type ClimateCellRow } from '../rows.js';
import { readOne, type EngineClient } from '../supabase.js';

function band(
  p10: number,
  p50: number,
  p90: number,
): { p10_day_of_year: number; p50_day_of_year: number; p90_day_of_year: number } {
  return { p10_day_of_year: p10, p50_day_of_year: p50, p90_day_of_year: p90 };
}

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
