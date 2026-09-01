import {
  climateCellColumns,
  containerColumns,
  greenhouseColumns,
  locationColumns,
  plantingColumns,
  spaceColumns,
  type ClimateCellColumns,
} from '@trellis/db/garden';
import { send, type ColumnValues, type LooseDatabase } from '@trellis/db/postgrest';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GardenSpace } from '@trellis/domain';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

/** The client this command writes with. */
export type DevGardenClient = SupabaseClient<LooseDatabase>;

/**
 * Opens a client against the project the environment file names, which read on
 * 1 September 2026 is the development project under `development`.
 *
 * No session and no storage: this runs in a terminal against the secret key,
 * which bypasses row level security, so there is nothing to persist.
 *
 * @param url - The project address.
 * @param secretKey - The project's secret key.
 * @returns A client for that project.
 */
export function createDevGardenClient(url: string, secretKey: string): DevGardenClient {
  return createClient<LooseDatabase>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** A row that came back carrying the identity Postgres gave it. */
const identitySchema = z.object({ id: z.uuid() });

/** A published crop, which is what a planting has to name. */
const publishedCropSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  published_version: z.int(),
});

/** What one load wrote, for the line the command prints. */
export interface LoadedGarden {
  readonly spaceId: string;
  readonly containers: number;
  readonly plantings: number;
}

/** Writes the measured cell, leaving an existing one alone. */
async function writeClimateCell(client: DevGardenClient, cell: ClimateCell): Promise<void> {
  await send('climate_cells', () =>
    client
      .from('climate_cells')
      .upsert(climateCellColumns(cell) as ColumnValues<ClimateCellColumns>, {
        onConflict: 'cell_key',
      }),
  );
}

/** Every published crop the garden names, refusing one the project has not published. */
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

/** Writes one row and returns the identity Postgres gave it. */
async function insertOne(
  client: DevGardenClient,
  table: string,
  row: Record<string, unknown>,
): Promise<string> {
  const { data } = await send(table, () => client.from(table).insert(row).select('id').single());
  return identitySchema.parse(data).id;
}

/**
 * Writes the greenhouse profile, where the fixture declares one.
 *
 * Its own write rather than part of the space, because the profile is its own
 * table keyed on the space. A greenhouse loaded without one is a garden the
 * engine refuses to assemble at all: `gardenSpaceSchema` states that a
 * greenhouse must carry a profile, because without one nothing can tell whether
 * a frost offset applies.
 */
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

/** Writes every container the fixture declares, against the identity each was given. */
async function writeContainers(
  client: DevGardenClient,
  spaceId: string,
  space: GardenSpace,
): Promise<ReadonlyMap<string, string>> {
  const written = new Map<string, string>();
  for (const container of space.containers) {
    const id = await insertOne(client, 'containers', {
      ...containerColumns(container),
      garden_space_id: spaceId,
    });
    written.set(container.id, id);
  }
  return written;
}

/** What one planting needs from the rest of the load before it can be written. */
interface PlantingContext {
  readonly spaceId: string;
  readonly containerIds: ReadonlyMap<string, string>;
  readonly crops: ReadonlyMap<string, z.infer<typeof publishedCropSchema>>;
  readonly records: ReadonlyMap<string, CropRecord>;
}

/** Writes one planting, refusing one that names something the fixture never declared. */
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
  await insertOne(client, 'plantings', {
    ...plantingColumns(planting, record),
    crop_version: crop.published_version,
    garden_space_id: context.spaceId,
    container_id: containerId,
    crop_id: crop.id,
  });
}

/**
 * Writes one committed garden fixture into a project, under one profile.
 *
 * Always a new space rather than an update: a fixture has no database identity
 * of its own, so matching an existing row would mean guessing which one it was.
 * Loading the same fixture twice gives the gardener two gardens, which is a
 * state the product allows and the pass handles.
 *
 * @param client - The client to write with.
 * @param profileId - The profile that will own the garden.
 * @param space - The garden the fixture declares.
 * @param cell - The measured climate cell for its coordinate.
 * @param records - The curated crop records, keyed by slug.
 * @returns What was written.
 * @throws {Error} When a write fails or the garden plants an unpublished crop.
 */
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

  const locationId = await insertOne(client, 'locations', {
    ...locationColumns(space),
    profile_id: profileId,
    climate_cell_key: cell.cell_key,
  });
  const spaceId = await insertOne(client, 'garden_spaces', {
    ...spaceColumns(space),
    profile_id: profileId,
    location_id: locationId,
  });
  await writeGreenhouse(client, spaceId, space);

  const containerIds = await writeContainers(client, spaceId, space);
  for (const planting of space.plantings) {
    await writePlanting(client, planting, { spaceId, containerIds, crops, records });
  }

  return { spaceId, containers: space.containers.length, plantings: space.plantings.length };
}
