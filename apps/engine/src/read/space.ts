import { cropRecordSchema, type CropRecord } from '@trellis/crop-schema/pure';
import { gardenSpaceSchema, type GardenSpace } from '@trellis/domain';

import {
  containerRowSchema,
  cropRowSchema,
  greenhouseProfileRowSchema,
  greenhouseReadingRowSchema,
  locationRowSchema,
  plantingRowSchema,
  profileRowSchema,
  spaceRowSchema,
  type ContainerRow,
  type CropRow,
  type LocationRow,
  type PlantingRow,
  type ProfileRow,
  type SpaceRow,
} from '../rows.js';
import { readOne, readRows, type EngineClient } from '../supabase.js';
import { calendarDayIn } from '../timezone.js';

/**
 * Context assembly, which is a pure read and nothing else.
 *
 * The generator is a pure function of what this returns, so everything it will
 * ever see is gathered here and nothing below this file talks to a database.
 * That is what makes a pass replayable and what lets the same three steps run
 * behind a cron and behind an event.
 */

/** Everything one garden space is, as the engine plans against it. */
export interface SpaceState {
  readonly space: GardenSpace;
  /** The gardener, for the unit settings and the weekly time budget. */
  readonly profile: ProfileRow;
  /** Where the garden is, which is where its weather and its climate cell come from. */
  readonly location: LocationRow;
  /** Every published crop, keyed by slug, which is what a planting names. */
  readonly crops: ReadonlyMap<string, CropRecord>;
}

/** Turns a nullable column into an absent property, which is what the domain expects. */
function optional<TValue>(key: string, value: TValue | null): Record<string, TValue> {
  return value === null ? {} : { [key]: value };
}

/** Turns a container row into the shape the domain states. */
function containerFrom(row: ContainerRow): Record<string, unknown> {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    depth_cm: row.depth_cm,
    quantity: row.quantity,
    ...optional('depth_band', row.depth_band),
    ...optional('length_cm', row.length_cm),
    ...optional('length_band', row.length_band),
    ...optional('width_cm', row.width_cm),
    ...optional('width_band', row.width_band),
    ...optional('volume_l', row.volume_l),
    ...optional('growing_medium', row.growing_medium),
    ...optional('already_filled', row.already_filled),
    ...optional('resting_since', row.resting_since),
  };
}

/**
 * Turns a planting row into the shape the domain states.
 *
 * Two timestamps become calendar days here, in the garden's own timezone. A
 * planting is sown on a day rather than at an instant, and which day that was
 * is a fact about the garden and not about the data centre the pass ran in.
 */
function plantingFrom(
  row: PlantingRow,
  slugById: ReadonlyMap<string, string>,
  timeZone: string,
): Record<string, unknown> {
  const slug = slugById.get(row.crop_id);
  if (slug === undefined) {
    throw new Error(`Planting ${row.id} names crop ${row.crop_id}, which is not published.`);
  }
  const startedOn =
    row.started_at === null ? null : calendarDayIn(timeZone, new Date(row.started_at));
  return {
    id: row.id,
    container_id: row.container_id,
    crop_slug: slug,
    quantity: row.quantity,
    source: row.source,
    status: row.status,
    current_stage_key: row.current_stage_key,
    stage_entered_on: calendarDayIn(timeZone, new Date(row.stage_entered_at)),
    planting_year_index: row.planting_year_index,
    // What the gardener has said about already owning each kind of supply, read
    // back rather than assumed: `wantsSupply` refuses to raise an acquisition
    // job for a plant marked `have_it`, and a mark a scheduled pass could not
    // see asked them again for every packet of seed they had already dealt with.
    supply_marks: row.planting_supply_marks.map((held) => ({
      supply: held.supply,
      mark: held.mark,
    })),
    // The jobs that only ever happen once and are finished, read back rather
    // than derived: the validator refuses a `once_per_planting` candidate the
    // plant already records, and a stake the engine could not see would be
    // asked for again every week for the rest of the season.
    jobs_done: row.planting_jobs_done.map((held) => ({
      template_id: held.template_id,
      on: held.done_on,
    })),
    // What the gardener did on the day, read back rather than derived. Both
    // watering rules hold the next card back on the first, and `hardeningChain`
    // reads the other two to decide the next day of the run and the day the
    // plants can go out. All three were built out of the task history until
    // `0031_what_the_gardener_did_on_the_day.sql` gave each a column. The
    // day the shade is standing until is the fourth of them, read for the same
    // reason: `readOpenTasks` sees released tasks alone, so an answered cover
    // card stops suppressing at once and the bed would be asked for again every
    // morning of the spell. See `0032_what_the_shade_is_standing_until.sql`.
    hardening_off_days_done: row.hardening_off_days_done,
    // The run of picking jobs the gardener answered *I did not*, read back for
    // the same reason: `askIfFinished` counts them and a run a scheduled pass
    // could not see would never reach the threshold, which is the whole of what
    // keeps a crop nobody is picking from generating cards for ever.
    empty_handed_pickings: row.empty_handed_pickings,
    ...optional('cultivar', row.cultivar),
    ...optional('raised_under_cover', row.raised_under_cover),
    ...optional('started_on', startedOn),
    ...optional('last_watered_on', row.last_watered_on),
    ...optional('last_hardened_off_on', row.last_hardened_off_on),
    ...optional('shade_up_until', row.shade_up_until),
    ...optional('still_picking_said_on', row.still_picking_said_on),
  };
}

/** Reads the space row itself, or nothing where the id names no live space. */
async function readSpaceRow(client: EngineClient, spaceId: string): Promise<SpaceRow | null> {
  return readOne(
    'garden_spaces',
    () =>
      client
        .from('garden_spaces')
        .select(
          'id,profile_id,name,exposure,placement,purpose,location_id,aspect_degrees,sun_hours_estimate,shade_level,grow_light,resting_since',
        )
        .eq('id', spaceId)
        .is('archived_at', null),
    spaceRowSchema,
  );
}

/** The greenhouse profile and readings, which only a greenhouse space has. */
async function readGreenhouse(
  client: EngineClient,
  spaceId: string,
): Promise<Record<string, unknown>> {
  const profile = await readOne(
    'greenhouse_profiles',
    () =>
      client
        .from('greenhouse_profiles')
        .select(
          'structure,heating,heater_set_point_c,ventilation,shading,thermometer,glazing_layers,floor_area_m2',
        )
        .eq('garden_space_id', spaceId),
    greenhouseProfileRowSchema,
  );
  if (profile === null) return {};
  const readings = await readRows(
    'greenhouse_readings',
    () =>
      client
        .from('greenhouse_readings')
        .select('reading_kind,value,observed_at,source')
        .eq('garden_space_id', spaceId)
        .order('observed_at', { ascending: true }),
    greenhouseReadingRowSchema,
  );
  return {
    greenhouse: {
      structure: profile.structure,
      heating: profile.heating,
      ventilation: profile.ventilation,
      shading: profile.shading,
      thermometer: profile.thermometer,
      ...optional('heater_set_point_c', profile.heater_set_point_c),
      ...optional('glazing_layers', profile.glazing_layers),
      ...optional('floor_area_m2', profile.floor_area_m2),
    },
    greenhouse_readings: readings.map((row) => ({
      kind: row.reading_kind,
      value: row.value,
      observed_at: row.observed_at,
      source: row.source,
    })),
  };
}

/** Every published crop, as the record the curator validated. */
async function readCrops(client: EngineClient): Promise<readonly CropRow[]> {
  return readRows(
    'crops',
    () => client.from('crops').select('id,slug,published_version,document').order('slug'),
    cropRowSchema,
  );
}

/**
 * Reads one garden space and everything the generator is allowed to see about it.
 *
 * @param client - The database client.
 * @param spaceId - The space to assemble.
 * @returns The space, its owner, its place and the crop catalogue, or null when
 *   the id names no live space.
 * @throws {Error} When a row is missing something the domain requires, which is
 *   a database that disagrees with the schema rather than a runtime condition.
 */
export async function readSpaceState(
  client: EngineClient,
  spaceId: string,
): Promise<SpaceState | null> {
  const row = await readSpaceRow(client, spaceId);
  if (row === null) return null;

  const location = await readOne(
    'locations',
    () =>
      client
        .from('locations')
        .select('id,label,latitude,longitude,timezone,country,admin1,source')
        .eq('id', row.location_id),
    locationRowSchema,
  );
  if (location === null) throw new Error(`Space ${spaceId} names a location that is not there.`);

  const profile = await readOne(
    'profiles',
    () =>
      client
        .from('profiles')
        .select(
          'id,timezone,length_unit_system,temperature_unit,' +
            'time_investment_amount,time_investment_unit,time_investment_period',
        )
        .eq('id', row.profile_id),
    profileRowSchema,
  );
  if (profile === null) throw new Error(`Space ${spaceId} names a profile that is not there.`);

  const containers = await readRows(
    'containers',
    () =>
      client
        .from('containers')
        .select(
          'id,kind,label,depth_cm,depth_band,length_cm,length_band,width_cm,width_band,volume_l,growing_medium,already_filled,resting_since,quantity',
        )
        .eq('garden_space_id', spaceId)
        // A container the gardener has taken out, the way an archived space is
        // already left out of the pass above. Its plants were written `removed`
        // in the same statement, so every rule is already silent about them;
        // this is what stops the fill job being raised for a pot that is gone.
        // See `0037_before_something_is_gone.sql`.
        .is('archived_at', null)
        .order('id'),
    containerRowSchema,
  );
  const plantings = await readRows(
    'plantings',
    () =>
      client
        .from('plantings')
        .select(
          'id,container_id,crop_id,cultivar,quantity,source,status,current_stage_key,stage_entered_at,started_at,planting_year_index,raised_under_cover,last_watered_on,hardening_off_days_done,last_hardened_off_on,shade_up_until,empty_handed_pickings,still_picking_said_on,planting_supply_marks(supply,mark),planting_jobs_done(template_id,done_on)',
        )
        .eq('garden_space_id', spaceId)
        .order('id'),
    plantingRowSchema,
  );

  const crops = await readCrops(client);
  const greenhouse = await readGreenhouse(client, spaceId);
  const slugById = new Map(crops.map((crop) => [crop.id, crop.slug]));

  const space = gardenSpaceSchema.parse({
    id: row.id,
    name: row.name,
    exposure: row.exposure,
    placement: row.placement,
    location: {
      label: location.label,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone,
      country: location.country,
      source: location.source,
      ...optional('admin1', location.admin1),
    },
    shade_level: row.shade_level,
    grow_light: row.grow_light,
    containers: containers.map(containerFrom),
    plantings: plantings.map((planting) => plantingFrom(planting, slugById, location.timezone)),
    ...optional('sun_hours_estimate', row.sun_hours_estimate),
    ...optional('purpose', row.purpose),
    ...optional('aspect_degrees', row.aspect_degrees),
    ...optional('resting_since', row.resting_since),
    ...greenhouse,
  });

  return {
    space,
    profile,
    location,
    crops: new Map(crops.map((crop) => [crop.slug, cropRecordSchema.parse(crop.document)])),
  };
}

/**
 * Every live space one gardener owns.
 *
 * Two readers, and both of them are a budget. The weekly release cap is the
 * gardener's time and a bed does not have any, and the daily message is one
 * message about a whole garden rather than one per bed. Neither can be counted
 * per space, so both start here.
 *
 * @param client - The database client.
 * @param profileId - The gardener.
 * @returns Their live space ids.
 */
export async function readOwnedSpaceIds(
  client: EngineClient,
  profileId: string,
): Promise<readonly string[]> {
  const rows = await readRows(
    'garden_spaces',
    () =>
      client.from('garden_spaces').select('id').eq('profile_id', profileId).is('archived_at', null),
    spaceRowSchema.pick({ id: true }),
  );
  return rows.map((row) => row.id);
}
