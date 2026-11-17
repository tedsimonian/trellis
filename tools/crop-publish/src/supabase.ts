import type { Database, Json, TableName } from '@trellis/db/database';
import { send, type ColumnValues } from '@trellis/db/postgrest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import type { CropChildRow, CropRow } from './rows.js';
import type { PublishTarget } from './target.js';

const POSTGREST_MAX_ROWS = 1000;

export type ChildTableName = Extract<
  TableName,
  `crop_${'stages' | 'greenhouse_targets' | 'problems' | 'sources' | 'conflicts'}`
>;

export type PublishClient = SupabaseClient<Database>;

export function createPublishClient(target: PublishTarget): PublishClient {
  return createClient<Database>(target.url, target.secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function readAll<TRow>(
  client: PublishClient,
  table: TableName,
  columns: string,
  orderBy: string,
  rowSchema: z.ZodType<TRow>,
): Promise<TRow[]> {
  const rows: TRow[] = [];
  for (let first = 0; ; first += POSTGREST_MAX_ROWS) {
    const { data } = await send(table, () =>
      client
        .from(table)
        .select(columns)
        .order(orderBy)
        .range(first, first + POSTGREST_MAX_ROWS - 1),
    );
    const page = z.array(rowSchema).parse(data);
    rows.push(...page);
    if (page.length < POSTGREST_MAX_ROWS) return rows;
  }
}

export async function countRows(client: PublishClient, table: TableName): Promise<number> {
  const { count } = await send(table, () =>
    client.from(table).select('*', { count: 'exact', head: true }),
  );
  if (count === null) throw new Error(`${table}: the server returned no row count.`);
  return count;
}

const publishedCropSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  published_version: z.number().int(),
  document: z.unknown(),
});
export type PublishedCropRow = z.infer<typeof publishedCropSchema>;

const childRowSchema = z.object({ crop_id: z.uuid() });

const revisionRowSchema = z.object({ crop_id: z.uuid(), version: z.number().int() });

export async function readPublishedCrops(client: PublishClient): Promise<PublishedCropRow[]> {
  return readAll(
    client,
    'crops',
    'id,slug,published_version,document',
    'slug',
    publishedCropSchema,
  );
}

export async function countChildRowsByCrop(
  client: PublishClient,
  table: ChildTableName,
): Promise<ReadonlyMap<string, number>> {
  const rows = await readAll(client, table, 'crop_id', 'crop_id', childRowSchema);
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.crop_id, (counts.get(row.crop_id) ?? 0) + 1);
  }
  return counts;
}

export async function readRevisionKeys(client: PublishClient): Promise<ReadonlySet<string>> {
  const rows = await readAll(
    client,
    'crop_revisions',
    'crop_id,version',
    'crop_id',
    revisionRowSchema,
  );
  return new Set(rows.map((row) => revisionKey(row.crop_id, row.version)));
}

export function revisionKey(cropId: string, version: number): string {
  return `${cropId}@${version}`;
}

export async function upsertCrop(
  client: PublishClient,
  row: ColumnValues<CropRow>,
): Promise<string> {
  const { data } = await send('crops', () =>
    client.from('crops').upsert(row, { onConflict: 'slug' }).select('id').single(),
  );
  return z.object({ id: z.uuid() }).parse(data).id;
}

export async function replaceChildRows(
  client: PublishClient,
  table: ChildTableName,
  cropId: string,
  rows: readonly CropChildRow[],
): Promise<void> {
  await send(table, () => client.from(table).delete().filter('crop_id', 'eq', cropId));
  if (rows.length === 0) return;

  await send(table, () =>
    client.from(table).insert(rows.map((row) => ({ ...row, crop_id: cropId }))),
  );
}

export async function insertRevision(
  client: PublishClient,
  cropId: string,
  version: number,
  document: Json,
): Promise<void> {
  await send('crop_revisions', () =>
    client
      .from('crop_revisions')
      .upsert(
        { crop_id: cropId, version, document },
        { onConflict: 'crop_id,version', ignoreDuplicates: true },
      ),
  );
}
