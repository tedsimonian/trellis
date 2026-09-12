import { forecastFor } from '../onboarding/season-for';
import { supabase } from '../supabase';

import type { GardenReadSteps, ReadAnswer } from './restore';

/**
 * The four reads that fetch a gardener's own garden, against the real database.
 *
 * None of them is a function call. The signed-in role holds SELECT on all five
 * tables and the read policies scope every one of them to the gardener who owns
 * it, so asking for "my spaces" is a plain read that can only answer with their
 * own. `climate_cells` is scoped differently and not exempt: a cell is a
 * measurement of a coordinate rather than anything of anybody's, so its policy
 * lets every signed-in gardener read every row, which is
 * `climate_cells_reference_read` in
 * `0047_a_reference_table_every_signed_in_gardener_can_read.sql`. This comment
 * said it needed no policy at all until 1 September 2026, and on the hosted
 * projects that was the difference between a read and nothing: the platform's
 * own event trigger switches row level security on for every table created in
 * `public`, and a table with it on and no policy answers every reader with
 * nought rows, no error and HTTP 200. The crop tables the plantings read
 * through are in the same position and covered by the same migration.
 *
 * The whole garden could be one query with more embedding in it. It is four
 * because two of them are not about the garden: the profile carries the week
 * the plan is built against, and the cell is keyed on a coordinate rather than
 * on a gardener, so neither hangs off `garden_spaces` at all. Embedding the
 * greenhouse profile in the space read is possible and is left alone
 * deliberately: PostgREST decides between an object and an array for a
 * one-to-one embed by inspecting the constraint, and a read whose shape depends
 * on that is a read that changes shape when the schema is touched.
 */

/**
 * How long any of the reads may take before it is abandoned.
 *
 * The same ten seconds the garden write, the town lookup and the forecast are
 * given, because all of them are one round trip to a hosted service over the
 * same phone connection. It matters more here than anywhere else: the gardener
 * is looking at a blank canvas while this runs, so a request with no ceiling is
 * an app that never opens.
 */
const READ_TIMEOUT_MS = 10_000;

/**
 * The columns the garden read asks for, as PostgREST names them.
 *
 * `locations!inner` because a space with no place cannot be planned for at all.
 * The containers and the plantings come back as the embedded arrays the space
 * owns, and `crops!inner(slug)` is the one join that turns a planting's crop
 * identity back into the slug a curated record is keyed on. What the gardener
 * already has comes back the same way, embedded on the plant it is about,
 * because the acquisition family reads it and a garden restored without it
 * would ask for every packet of seed again. What has already been done to the
 * plant once and for all is the second of that pair, for the same reason: the
 * validator refuses a `once_per_planting` job the plant records, so a stake left
 * behind would be asked for again on the next handset. What the gardener did on
 * the day is three plain columns rather than a table, because each is one fact
 * about the plant: the day it was last watered, which both watering rules hold
 * the next card back on, and how far its hardening-off run has got, which is
 * what dates the move into the ground. The day the shade over a plant is
 * standing until is a fourth of the same kind, and it is what stops a gardener
 * being asked to shade a bed they already shaded every morning of a hot spell.
 * Nothing here is a column the read policies do not already allow.
 */
const GARDEN_COLUMNS = [
  'id,name,exposure,placement,purpose,aspect_degrees,sun_hours_estimate,shade_level,grow_light,created_at,resting_since,rest_offered_on,still_tending_said_on,rested_while_away_on',
  'locations!inner(id,label,latitude,longitude,timezone,country,admin1,source,climate_cell_key)',
  'containers(id,kind,label,depth_cm,depth_band,length_cm,length_band,width_cm,width_band,volume_l,growing_medium,already_filled,resting_since,quantity,archived_at)',
  'plantings(id,container_id,cultivar,quantity,source,status,current_stage_key,stage_entered_at,started_at,planting_year_index,raised_under_cover,last_watered_on,hardening_off_days_done,last_hardened_off_on,shade_up_until,empty_handed_pickings,still_picking_said_on,crops!inner(slug),planting_supply_marks(supply,mark),planting_jobs_done(template_id,done_on))',
].join(',');

/** The greenhouse columns, which are the ones the domain's own profile carries. */
const GREENHOUSE_COLUMNS =
  'garden_space_id,structure,heating,heater_set_point_c,ventilation,shading,thermometer,glazing_layers,floor_area_m2';

/**
 * The profile columns a garden is planned against.
 *
 * How much time the gardener will give, and nothing else. Three columns rather
 * than one because that is what the answer is, and `weekly_time_budget` is not
 * among them: a band is a coarser statement of the same answer, so reading it
 * would be reading the same answer twice.
 */
const PROFILE_COLUMNS = 'time_investment_amount,time_investment_unit,time_investment_period';

/** The cell columns, which are exactly the ones a garden write puts there. */
const CELL_COLUMNS =
  'cell_key,latitude,longitude,hardiness_zone,zone_source,derived_hardiness_zone,mean_annual_extreme_min_c,last_frost_doy_p10,last_frost_doy_p50,last_frost_doy_p90,first_frost_doy_p10,first_frost_doy_p50,first_frost_doy_p90,growing_season_days,soil_temp_10c_doy,source_note,computed_at';

/**
 * Asks for every live space this gardener owns, with everything standing in it.
 *
 * Archived spaces are left out, for the reason `readOwnSpaces` leaves them out:
 * a space the gardener has put behind them is not a place a plant can go into,
 * and drawing one would be the garden showing a bed they have finished with.
 *
 * @returns The rows, untyped, which `restore.ts` parses.
 */
async function readSpaces(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('garden_spaces')
    .select(GARDEN_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

/**
 * Asks for the greenhouse profile of every space of theirs that is under glass.
 *
 * All of them in one read rather than one read per space, because a gardener
 * with four beds and a greenhouse would otherwise pay four round trips to learn
 * that four of their spaces have no glass over them.
 *
 * @returns The rows, untyped.
 */
async function readGreenhouses(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('greenhouse_profiles')
    .select(GREENHOUSE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

/**
 * Asks for this gardener's own profile row.
 *
 * The row is not named. `profiles_own_read` scopes the table to the caller, so
 * the read can only answer with theirs and naming an identifier would be the
 * client restating a rule the database already holds.
 *
 * @returns The row, untyped.
 */
async function readProfile(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

/**
 * Asks for the measured climate cell a garden's place sits in.
 *
 * @param cellKey - The key the garden's location carries.
 * @returns The row, untyped.
 */
async function readCell(cellKey: string): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('climate_cells')
    .select(CELL_COLUMNS)
    .eq('cell_key', cellKey)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

/** Every call reading a garden back makes, against the real database and the real sky. */
export const gardenReadSteps: GardenReadSteps = {
  readSpaces,
  readGreenhouses,
  readProfile,
  readCell,
  readForecast: forecastFor,
};
