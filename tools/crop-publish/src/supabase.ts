import type { Json, TableName } from '@trellis/db/database';
import { readAllPages, send, type ColumnValues } from '@trellis/db/postgrest';
import type { SecretKeyClient } from '@trellis/db/secret-key-client';
import { z } from 'zod';

import type { CropChildRow, CropRow } from './rows.js';

export type ChildTableName = Extract<
  TableName,
  `crop_${'stages' | 'greenhouse_targets' | 'problems' | 'sources' | 'conflicts'}`
>;

export async function countRows(client: SecretKeyClient, table: TableName): Promise<number> {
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

export async function readPublishedCrops(client: SecretKeyClient): Promise<PublishedCropRow[]> {
  return readAllPages(
    'crops',
    (from, to) =>
      client
        .from('crops')
        .select('id,slug,published_version,document')
        .order('slug')
        .range(from, to),
    publishedCropSchema,
  );
}

export async function countChildRowsByCrop(
  client: SecretKeyClient,
  table: ChildTableName,
): Promise<ReadonlyMap<string, number>> {
  const rows = await readAllPages(
    table,
    (from, to) => client.from(table).select('crop_id').order('crop_id').range(from, to),
    childRowSchema,
  );
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.crop_id, (counts.get(row.crop_id) ?? 0) + 1);
  }
  return counts;
}

export async function readRevisionKeys(client: SecretKeyClient): Promise<ReadonlySet<string>> {
  const rows = await readAllPages(
    'crop_revisions',
    (from, to) =>
      client.from('crop_revisions').select('crop_id,version').order('crop_id').range(from, to),
    revisionRowSchema,
  );
  return new Set(rows.map((row) => revisionKey(row.crop_id, row.version)));
}

export function revisionKey(cropId: string, version: number): string {
  return `${cropId}@${version}`;
}

export async function upsertCrop(
  client: SecretKeyClient,
  row: ColumnValues<CropRow>,
): Promise<string> {
  const { data } = await send('crops', () =>
    client.from('crops').upsert(row, { onConflict: 'slug' }).select('id').single(),
  );
  return z.object({ id: z.uuid() }).parse(data).id;
}

export async function replaceChildRows(
  client: SecretKeyClient,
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
  client: SecretKeyClient,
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
