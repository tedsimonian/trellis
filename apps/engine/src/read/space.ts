import { cropRecordSchema, type CropRecord } from '@trellis/crop-schema/pure';
import {
  gardenSpaceFrom,
  STORED_GREENHOUSE_COLUMNS,
  STORED_GREENHOUSE_READING_COLUMNS,
  STORED_SPACE_COLUMNS,
  storedGreenhouseReadingRowSchema,
  storedGreenhouseRowSchema,
  storedSpaceIdentityRowSchema,
  storedSpaceRowSchema,
  type StoredGreenhouseReadingRow,
  type StoredGreenhouseRow,
} from '@trellis/db/garden-read';
import type { GardenSpace } from '@trellis/domain';
import { z } from 'zod';

import { cropRowSchema, profileRowSchema, type CropRow, type ProfileRow } from '../rows.js';
import { readOne, readRows, type EngineClient } from '../supabase.js';

export interface CropFault {
  readonly slug: string;
  readonly field: string;
  readonly error: string;
}

export interface SpaceState {
  readonly space: GardenSpace;
  readonly profile: ProfileRow;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly skipped: readonly CropFault[];
}

const ownedSpaceRowSchema = storedSpaceRowSchema.extend({ profile_id: z.uuid() });

type OwnedSpaceRow = z.infer<typeof ownedSpaceRowSchema>;

const LIVE_SPACE_COLUMNS = `${STORED_SPACE_COLUMNS},profile_id`;

const PROFILE_COLUMNS =
  'id,timezone,locale,length_unit_system,temperature_unit,' +
  'time_investment_amount,time_investment_unit,time_investment_period';

async function readSpaceRow(client: EngineClient, spaceId: string): Promise<OwnedSpaceRow | null> {
  return readOne(
    'garden_spaces',
    () =>
      client
        .from('garden_spaces')
        .select(LIVE_SPACE_COLUMNS)
        .eq('id', spaceId)
        .is('archived_at', null),
    ownedSpaceRowSchema,
  );
}

function withoutArchivedContainers(space: OwnedSpaceRow): OwnedSpaceRow {
  const containers = space.containers.filter((row) => row.archived_at === null);
  const live = new Set(containers.map((row) => row.id));
  return {
    ...space,
    containers,
    plantings: space.plantings.filter((row) => live.has(row.container_id)),
  };
}

async function readGreenhouse(
  client: EngineClient,
  spaceId: string,
): Promise<{
  readonly profile: StoredGreenhouseRow | null;
  readonly readings: readonly StoredGreenhouseReadingRow[];
}> {
  const profile = await readOne(
    'greenhouse_profiles',
    () =>
      client
        .from('greenhouse_profiles')
        .select(STORED_GREENHOUSE_COLUMNS)
        .eq('garden_space_id', spaceId),
    storedGreenhouseRowSchema,
  );
  if (profile === null) return { profile, readings: [] };
  const readings = await readRows(
    'greenhouse_readings',
    () =>
      client
        .from('greenhouse_readings')
        .select(STORED_GREENHOUSE_READING_COLUMNS)
        .eq('garden_space_id', spaceId)
        .order('observed_at', { ascending: true }),
    storedGreenhouseReadingRowSchema,
  );
  return { profile, readings };
}

async function readCrops(
  client: EngineClient,
  slugs: readonly string[],
): Promise<readonly CropRow[]> {
  if (slugs.length === 0) return [];
  return readRows(
    'crops',
    () =>
      client
        .from('crops')
        .select('id,slug,published_version,document')
        .in('slug', [...slugs])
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
  const stored = await readSpaceRow(client, spaceId);
  if (stored === null) return null;
  const row = withoutArchivedContainers(stored);

  const profile = await readOne(
    'profiles',
    () => client.from('profiles').select(PROFILE_COLUMNS).eq('id', row.profile_id),
    profileRowSchema,
  );
  if (profile === null) throw new Error(`Space ${spaceId} names a profile that is not there.`);

  const slugs = [...new Set(row.plantings.map((planting) => planting.crops.slug))];
  const grown = recordsOf(await readCrops(client, slugs));
  const greenhouse = await readGreenhouse(client, spaceId);

  return {
    space: gardenSpaceFrom(row, greenhouse.profile, greenhouse.readings),
    profile,
    crops: grown.records,
    skipped: grown.skipped,
  };
}

export async function readOwnedSpaceIds(
  client: EngineClient,
  profileId: string,
): Promise<readonly string[]> {
  const rows = await readRows(
    'garden_spaces',
    () =>
      client.from('garden_spaces').select('id').eq('profile_id', profileId).is('archived_at', null),
    storedSpaceIdentityRowSchema.pick({ id: true }),
  );
  return rows.map((row) => row.id);
}
