import type { CropRecord } from '@trellis/crop-schema';
import { createClient, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import type { CropChildRow, CropRow } from './rows.js';
import type { PublishTarget } from './target.js';

/**
 * One table, as loosely as the client will accept.
 *
 * There are no generated database types in this repository yet, and this
 * command deliberately does not wait for them: every response it reads is
 * parsed with Zod at the boundary instead, which is a stronger check than a
 * generated type because it runs against the bytes the server actually sent.
 * The client still needs a schema to resolve `from(table)` against, so this is
 * the widest one it accepts.
 */
export interface CatalogueTable {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
}

/**
 * A row interface, widened into the shape the client's writes accept.
 *
 * TypeScript gives an implicit index signature to a mapped type and withholds
 * one from an interface, and the client's `insert` and `upsert` want a value
 * with one. Mapping the row through this is what lets the typed row shapes in
 * `rows.ts` stay interfaces, which is the repository's own convention, without
 * a cast at the call site.
 */
export type ColumnValues<TRow> = { readonly [Key in keyof TRow]: TRow[Key] };

/** The public schema, as far as this command is concerned. */
export interface CatalogueDatabase {
  public: {
    Tables: Record<string, CatalogueTable>;
    Views: Record<string, CatalogueTable>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

/**
 * How many rows one request may return.
 *
 * A thousand is PostgREST's own ceiling on a Supabase project, so asking for
 * more in one request silently returns a thousand. Every read below pages at
 * this size and stops on the first short page, which is what keeps a count
 * honest once the catalogue outgrows one page.
 */
const PAGE_SIZE = 1000;

/** The client this command writes with. */
export type PublishClient = SupabaseClient<CatalogueDatabase>;

/**
 * Opens a client against the project the target names.
 *
 * No session and no storage: this runs in a terminal against the secret key,
 * which bypasses row level security, so there is nothing to persist and
 * nothing to refresh.
 *
 * @param target - The checked address and key.
 * @returns A client for that project.
 */
export function createPublishClient(target: PublishTarget): PublishClient {
  return createClient<CatalogueDatabase>(target.url, target.secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * How many times one request is attempted before the run gives up.
 *
 * Publishing the whole catalogue is around eighty requests over a public
 * network, and one dropped connection killing the run is not a useful failure
 * when every write is already idempotent. Three attempts, because a fault that
 * survives two retries is not the kind a third would clear.
 */
const MAX_ATTEMPTS = 3;

/** How long to wait after the first failed attempt, in milliseconds. Multiplied by the attempt. */
const RETRY_DELAY_MS = 500;

/** Any response this command reads, which is every response that can carry an error. */
interface Responded {
  readonly error: PostgrestError | null;
}

/**
 * Turns a failed request into an error naming the table it failed on.
 *
 * Every part Supabase filled in is printed, because a transport failure
 * sometimes carries only a code and reporting an empty message helps nobody.
 *
 * @param table - The table the request was against.
 * @param error - What Supabase reported.
 * @throws {Error} Always.
 */
function raise(table: string, error: PostgrestError): never {
  const said = [error.message, error.details, error.hint, error.code].filter(
    (part) => typeof part === 'string' && part !== '',
  );
  const detail = said.length === 0 ? 'the request failed with no message' : said.join(' | ');
  throw new Error(`${table}: ${detail}`);
}

/**
 * Whether a failed response is worth trying again.
 *
 * A PostgREST error always carries a SQLSTATE, so an empty code means the
 * request never reached Postgres at all: a dropped connection, a gateway
 * timeout, or a body that was not JSON. Those clear on their own. A constraint
 * violation or a permission refusal never will, and retrying one only delays
 * the message that says what is wrong.
 *
 * @param response - The response to judge.
 * @returns True when another attempt could succeed.
 */
function isRetryable(response: Responded): boolean {
  return response.error !== null && response.error.code === '';
}

/**
 * Waits, so a retry does not land in the same moment as the failure.
 *
 * @param milliseconds - How long to wait.
 */
async function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/**
 * Sends one request, retrying a transport failure and raising anything else.
 *
 * The request is a function rather than a promise because a Supabase query
 * builder runs when it is awaited, so retrying means building it again.
 *
 * @param table - The table the request is against, named in any failure.
 * @param request - Builds and sends the request.
 * @returns The successful response.
 * @throws {Error} When the request fails and retrying will not help.
 */
async function send<TResponse extends Responded>(
  table: string,
  request: () => PromiseLike<TResponse>,
): Promise<TResponse> {
  let response = await request();
  for (let attempt = 1; attempt < MAX_ATTEMPTS && isRetryable(response); attempt += 1) {
    await pause(RETRY_DELAY_MS * attempt);
    response = await request();
  }
  if (response.error !== null) raise(table, response.error);
  return response;
}

/**
 * Reads a whole table, one page at a time.
 *
 * Ordered on purpose. Paging an unordered PostgREST query can return the same
 * row twice and miss another, because there is nothing making the server's page
 * boundaries stable between requests.
 *
 * @param client - The client to read with.
 * @param table - The table to read.
 * @param columns - The columns to select.
 * @param orderBy - The column to page in the order of.
 * @param rowSchema - The shape each row must have, checked at the boundary.
 * @returns Every row, in that order.
 * @throws {Error} When the request fails or a row is not the shape expected.
 */
async function readAll<TRow>(
  client: PublishClient,
  table: string,
  columns: string,
  orderBy: string,
  rowSchema: z.ZodType<TRow>,
): Promise<TRow[]> {
  const rows: TRow[] = [];
  for (let first = 0; ; first += PAGE_SIZE) {
    const { data } = await send(table, () =>
      client
        .from(table)
        .select(columns)
        .order(orderBy)
        .range(first, first + PAGE_SIZE - 1),
    );
    const page = z.array(rowSchema).parse(data);
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/**
 * Counts the rows in a table without fetching any of them.
 *
 * @param client - The client to read with.
 * @param table - The table to count.
 * @returns The exact row count.
 * @throws {Error} When the request fails or the server returns no count.
 */
export async function countRows(client: PublishClient, table: string): Promise<number> {
  const { count } = await send(table, () =>
    client.from(table).select('*', { count: 'exact', head: true }),
  );
  if (count === null) throw new Error(`${table}: the server returned no row count.`);
  return count;
}

/** The `crops` columns this command needs to decide what to do. */
const publishedCropSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  published_version: z.number().int(),
  document: z.unknown(),
});
export type PublishedCropRow = z.infer<typeof publishedCropSchema>;

/** A child row, read only to be counted against its crop. */
const childRowSchema = z.object({ crop_id: z.uuid() });

/** A published revision, read only to check that the current version has one. */
const revisionRowSchema = z.object({ crop_id: z.uuid(), version: z.number().int() });

/**
 * Reads every published crop.
 *
 * @param client - The client to read with.
 * @returns One row per slug, in slug order.
 */
export async function readPublishedCrops(client: PublishClient): Promise<PublishedCropRow[]> {
  return readAll(
    client,
    'crops',
    'id,slug,published_version,document',
    'slug',
    publishedCropSchema,
  );
}

/**
 * Counts a child table's rows against the crop each belongs to.
 *
 * @param client - The client to read with.
 * @param table - The child table to count.
 * @returns How many rows each crop has in that table.
 */
export async function countChildRowsByCrop(
  client: PublishClient,
  table: string,
): Promise<ReadonlyMap<string, number>> {
  const rows = await readAll(client, table, 'crop_id', 'crop_id', childRowSchema);
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.crop_id, (counts.get(row.crop_id) ?? 0) + 1);
  }
  return counts;
}

/**
 * Reads which versions of which crops have a published revision.
 *
 * @param client - The client to read with.
 * @returns The set of `<crop id>@<version>` pairs that exist.
 */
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

/**
 * The key a revision is identified by, which is its primary key written out.
 *
 * @param cropId - The crop.
 * @param version - The published version.
 * @returns The key used in the set above.
 */
export function revisionKey(cropId: string, version: number): string {
  return `${cropId}@${version}`;
}

/**
 * Writes one crop row, creating it or updating the one that holds its slug.
 *
 * `slug` is the identity a curated record carries, and it is unique in the
 * table, so conflicting on it is what makes a second run update rather than
 * duplicate. The row's `id` is never sent, so a crop that plantings already
 * point at keeps the identity they point at.
 *
 * @param client - The client to write with.
 * @param row - The crop row.
 * @returns The identity Postgres holds for that slug.
 * @throws {Error} When the write fails.
 */
export async function upsertCrop(
  client: PublishClient,
  row: ColumnValues<CropRow>,
): Promise<string> {
  const { data } = await send('crops', () =>
    client.from('crops').upsert(row, { onConflict: 'slug' }).select('id').single(),
  );
  return z.object({ id: z.uuid() }).parse(data).id;
}

/**
 * Replaces every child row a crop holds in one table.
 *
 * Deleted and rewritten rather than upserted, because a record that lost a
 * stage or a citation must lose the row as well, and an upsert leaves the old
 * one behind.
 *
 * @param client - The client to write with.
 * @param table - The child table.
 * @param cropId - The crop whose rows these are.
 * @param rows - The rows to write, without their crop.
 * @throws {Error} When either half fails.
 */
export async function replaceChildRows(
  client: PublishClient,
  table: string,
  cropId: string,
  rows: readonly ColumnValues<CropChildRow>[],
): Promise<void> {
  await send(table, () => client.from(table).delete().eq('crop_id', cropId));
  if (rows.length === 0) return;

  await send(table, () =>
    client
      .from(table)
      .insert(rows.map((row): Record<string, unknown> => ({ ...row, crop_id: cropId }))),
  );
}

/**
 * Records the revision this version was published as.
 *
 * Conflicting on the primary key rather than inserting blindly, so a run that
 * repairs a half-written crop writes the same revision again instead of
 * failing. Nothing here can touch an older revision: the key names one version,
 * and the caller has already refused any record whose content changed under a
 * version that is already published.
 *
 * @param client - The client to write with.
 * @param cropId - The crop.
 * @param version - The version being published.
 * @param document - The whole validated record.
 * @throws {Error} When the write fails.
 */
export async function upsertRevision(
  client: PublishClient,
  cropId: string,
  version: number,
  document: ColumnValues<CropRecord>,
): Promise<void> {
  await send('crop_revisions', () =>
    client
      .from('crop_revisions')
      .upsert({ crop_id: cropId, version, document }, { onConflict: 'crop_id,version' }),
  );
}
