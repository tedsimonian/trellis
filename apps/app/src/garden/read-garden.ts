import { forecastFor } from '../onboarding/season-for';
import { supabase } from '../supabase';

import type { GardenReadSteps, ReadAnswer } from './restore';

// A table with row level security on and no policy answers every reader with nought rows, no
// error and HTTP 200. https://supabase.com/docs/guides/database/postgres/row-level-security

const READ_TIMEOUT_MS = 10_000;

const GARDEN_COLUMNS = [
  'id,name,exposure,placement,purpose,aspect_degrees,sun_hours_estimate,shade_level,grow_light,created_at,resting_since,rest_offered_on,still_tending_said_on,rested_while_away_on',
  'locations!inner(id,label,latitude,longitude,timezone,country,admin1,source,climate_cell_key)',
  'containers(id,kind,label,depth_cm,depth_band,length_cm,length_band,width_cm,width_band,volume_l,growing_medium,already_filled,resting_since,quantity,archived_at)',
  'plantings(id,container_id,cultivar,quantity,source,status,current_stage_key,stage_entered_at,started_at,planting_year_index,raised_under_cover,last_watered_on,hardening_off_days_done,last_hardened_off_on,shade_up_until,empty_handed_pickings,still_picking_said_on,crops!inner(slug),planting_supply_marks(supply,mark),planting_jobs_done(template_id,done_on))',
].join(',');

const GREENHOUSE_COLUMNS =
  'garden_space_id,structure,heating,heater_set_point_c,ventilation,shading,thermometer,glazing_layers,floor_area_m2';

const PROFILE_COLUMNS = 'time_investment_amount,time_investment_unit,time_investment_period';

const CELL_COLUMNS =
  'cell_key,latitude,longitude,hardiness_zone,zone_source,derived_hardiness_zone,mean_annual_extreme_min_c,last_frost_doy_p10,last_frost_doy_p50,last_frost_doy_p90,first_frost_doy_p10,first_frost_doy_p50,first_frost_doy_p90,growing_season_days,soil_temp_10c_doy,source_note,computed_at';

async function readSpaces(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('garden_spaces')
    .select(GARDEN_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

// PostgREST decides between an object and an array for a one-to-one embed by inspecting the
// constraint, so an embedded greenhouse profile changes shape when the schema is touched.
// https://docs.postgrest.org/en/v12/references/api/resource_embedding.html
async function readGreenhouses(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('greenhouse_profiles')
    .select(GREENHOUSE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

async function readProfile(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

async function readCell(cellKey: string): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('climate_cells')
    .select(CELL_COLUMNS)
    .eq('cell_key', cellKey)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

export const gardenReadSteps: GardenReadSteps = {
  readSpaces,
  readGreenhouses,
  readProfile,
  readCell,
  readForecast: forecastFor,
};
