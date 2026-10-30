import { cropRecordSchema, type CropRecord } from '@trellis/crop-schema/pure';
import { gardenSpaceSchema, type GardenSpace } from '@trellis/domain';
import type { z } from 'zod';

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

export interface CropFault {
  readonly slug: string;
  readonly field: string;
  readonly error: string;
}

export interface SpaceState {
  readonly space: GardenSpace;
  readonly profile: ProfileRow;
  readonly location: LocationRow;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly skipped: readonly CropFault[];
}

function optional<TValue>(key: string, value: TValue | null): Record<string, TValue> {
  return value === null ? {} : { [key]: value };
}

function containerFrom(row: ContainerRow): Record<string, unknown> {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    ...optional('depth_cm', row.depth_cm),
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
    supply_marks: row.planting_supply_marks.map((held) => ({
      supply: held.supply,
      mark: held.mark,
    })),
    jobs_done: row.planting_jobs_done.map((held) => ({
      template_id: held.template_id,
      on: held.done_on,
    })),
    hardening_off_days_done: row.hardening_off_days_done,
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

async function readSpaceRow(client: EngineClient, spaceId: string): Promise<SpaceRow | null> {
  return readOne(
    'garden_spaces',
    () =>
      client
        .from('garden_spaces')
        .select(
          'id,profile_id,name,exposure,placement,purpose,location_id,aspect_degrees,has_window,sun_hours_estimate,shade_level,grow_light,resting_since',
        )
        .eq('id', spaceId)
        .is('archived_at', null),
    spaceRowSchema,
  );
}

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

async function readCrops(
  client: EngineClient,
  cropIds: readonly string[],
): Promise<readonly CropRow[]> {
  if (cropIds.length === 0) return [];
  return readRows(
    'crops',
    () =>
      client
        .from('crops')
        .select('id,slug,published_version,document')
        .in('id', [...cropIds])
        .order('slug'),
    cropRowSchema,
  );
}

export const WHOLE_RECORD = 'the whole record';

function faultOf(slug: string, error: z.ZodError): CropFault {
  const issue = error.issues[0];
  if (issue === undefined) return { slug, field: WHOLE_RECORD, error: 'It did not parse.' };
  return { slug, field: issue.path.join('.') || WHOLE_RECORD, error: issue.message };
}

interface ReadCrops {
  readonly records: ReadonlyMap<string, CropRecord>;
  readonly skipped: readonly CropFault[];
}

function recordsOf(rows: readonly CropRow[]): ReadCrops {
  const records = new Map<string, CropRecord>();
  const skipped: CropFault[] = [];
  for (const row of rows) {
    const parsed = cropRecordSchema.safeParse(row.document);
    if (parsed.success) records.set(row.slug, parsed.data);
    else skipped.push(faultOf(row.slug, parsed.error));
  }
  return { records, skipped };
}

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
          'id,timezone,locale,length_unit_system,temperature_unit,' +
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
        .is('archived_at', null)
        .order('id'),
    containerRowSchema,
  );
  const liveContainers = new Set(containers.map((row) => row.id));
  const heldPlantings = await readRows(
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
  const plantings = heldPlantings.filter((row) => liveContainers.has(row.container_id));

  const crops = await readCrops(client, [...new Set(plantings.map((row) => row.crop_id))]);
  const grown = recordsOf(crops);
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
    ...optional('has_window', row.has_window),
    ...optional('resting_since', row.resting_since),
    ...greenhouse,
  });

  return { space, profile, location, crops: grown.records, skipped: grown.skipped };
}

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
