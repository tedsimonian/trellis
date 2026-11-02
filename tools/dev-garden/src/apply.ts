import {
  climateCellColumns,
  containerColumns,
  greenhouseColumns,
  locationColumns,
  plantingColumns,
  spaceColumns,
  type ClimateCellColumns,
} from '@trellis/db/garden-write';
import type { Database, TableName } from '@trellis/db/database';
import { send, type ColumnValues, type Responded } from '@trellis/db/postgrest';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GardenSpace } from '@trellis/domain';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

type InsertableTable = Extract<
  TableName,
  'locations' | 'garden_spaces' | 'containers' | 'plantings'
>;

export type DevGardenClient = SupabaseClient<Database>;

// Supabase's secret key bypasses row level security, so a terminal run has no session to
// persist. https://supabase.com/docs/guides/api/api-keys
export function createDevGardenClient(url: string, secretKey: string): DevGardenClient {
  return createClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const identitySchema = z.object({ id: z.uuid() });

const publishedCropSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  published_version: z.int(),
});

export interface LoadedGarden {
  readonly spaceId: string;
  readonly containers: number;
  readonly plantings: number;
}

async function writeClimateCell(client: DevGardenClient, cell: ClimateCell): Promise<void> {
  await send('climate_cells', () =>
    client
      .from('climate_cells')
      .upsert(climateCellColumns(cell) as ColumnValues<ClimateCellColumns>, {
        onConflict: 'cell_key',
      }),
  );
}

async function readCrops(
  client: DevGardenClient,
  slugs: readonly string[],
): Promise<ReadonlyMap<string, z.infer<typeof publishedCropSchema>>> {
  const { data } = await send('crops', () =>
    client
      .from('crops')
      .select('id,slug,published_version')
      .in('slug', [...slugs]),
  );
  const rows = z.array(publishedCropSchema).parse(data);
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const missing = slugs.filter((slug) => !bySlug.has(slug));
  if (missing.length > 0) {
    throw new Error(
      `The garden plants ${missing.join(', ')}, which this project has not published. Run pnpm crops:publish first.`,
    );
  }
  return bySlug;
}

async function idOf(
  table: InsertableTable,
  insert: () => PromiseLike<Responded & { readonly data: unknown }>,
): Promise<string> {
  const { data } = await send(table, insert);
  return identitySchema.parse(data).id;
}

async function writeGreenhouse(
  client: DevGardenClient,
  spaceId: string,
  space: GardenSpace,
): Promise<void> {
  const greenhouse = space.greenhouse;
  if (greenhouse === undefined) return;
  await send('greenhouse_profiles', () =>
    client
      .from('greenhouse_profiles')
      .insert({ ...greenhouseColumns(greenhouse), garden_space_id: spaceId }),
  );
}

async function writeContainers(
  client: DevGardenClient,
  spaceId: string,
  space: GardenSpace,
): Promise<ReadonlyMap<string, string>> {
  const written = new Map<string, string>();
  for (const container of space.containers) {
    const id = await idOf('containers', () =>
      client
        .from('containers')
        .insert({
          ...containerColumns(container),
          garden_space_id: spaceId,
        })
        .select('id')
        .single(),
    );
    written.set(container.id, id);
  }
  return written;
}

interface PlantingContext {
  readonly spaceId: string;
  readonly containerIds: ReadonlyMap<string, string>;
  readonly crops: ReadonlyMap<string, z.infer<typeof publishedCropSchema>>;
  readonly records: ReadonlyMap<string, CropRecord>;
}

async function writePlanting(
  client: DevGardenClient,
  planting: GardenSpace['plantings'][number],
  context: PlantingContext,
): Promise<void> {
  const containerId = context.containerIds.get(planting.container_id);
  const crop = context.crops.get(planting.crop_slug);
  const record = context.records.get(planting.crop_slug);
  if (containerId === undefined || crop === undefined || record === undefined) {
    throw new Error(`Planting ${planting.id} names something the fixture does not declare.`);
  }
  await idOf('plantings', () =>
    client
      .from('plantings')
      .insert({
        ...plantingColumns(planting, record),
        crop_version: crop.published_version,
        garden_space_id: context.spaceId,
        container_id: containerId,
        crop_id: crop.id,
      })
      .select('id')
      .single(),
  );
}

export async function loadGarden(
  client: DevGardenClient,
  profileId: string,
  space: GardenSpace,
  cell: ClimateCell,
  records: ReadonlyMap<string, CropRecord>,
): Promise<LoadedGarden> {
  await writeClimateCell(client, cell);
  const slugs = [...new Set(space.plantings.map((planting) => planting.crop_slug))];
  const crops = await readCrops(client, slugs);

  const locationId = await idOf('locations', () =>
    client
      .from('locations')
      .insert({
        ...locationColumns(space),
        profile_id: profileId,
        climate_cell_key: cell.cell_key,
      })
      .select('id')
      .single(),
  );
  const spaceId = await idOf('garden_spaces', () =>
    client
      .from('garden_spaces')
      .insert({
        ...spaceColumns(space),
        profile_id: profileId,
        location_id: locationId,
      })
      .select('id')
      .single(),
  );
  await writeGreenhouse(client, spaceId, space);

  const containerIds = await writeContainers(client, spaceId, space);
  for (const planting of space.plantings) {
    await writePlanting(client, planting, { spaceId, containerIds, crops, records });
  }

  return { spaceId, containers: space.containers.length, plantings: space.plantings.length };
}
